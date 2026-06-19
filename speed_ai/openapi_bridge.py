import json
import logging
import re
import httpx
from datetime import date, timedelta
from pydantic import create_model
from langchain_core.tools import StructuredTool

log = logging.getLogger("speed_ai_openapi")

# Map date-time param fields to track which need normalization
_DATETIME_PARAM_KEYS: set[str] = set()

def _normalize_datetime(value: str) -> str:
    """Convert natural-language date strings to ISO-8601 UTC before hitting the backend."""
    if not isinstance(value, str):
        return value
    v = value.strip().lower()
    today = date.today()
    if v in ("today", "now"):
        return f"{today.isoformat()}T00:00:00Z"
    elif v == "end_of_today":
        return f"{today.isoformat()}T23:59:59Z"
    elif v == "tomorrow":
        return f"{(today + timedelta(days=1)).isoformat()}T00:00:00Z"
    elif v == "yesterday":
        return f"{(today - timedelta(days=1)).isoformat()}T00:00:00Z"
    # If it already looks like an ISO-8601 datetime, leave it alone
    if re.match(r"\d{4}-\d{2}-\d{2}", v):
        return value
    # Unknown natural-language date — default to today midnight UTC
    log.warning("Unknown date string %r — defaulting to today midnight UTC", value)
    return f"{today.isoformat()}T00:00:00Z"

def resolve_ref(ref: str, spec: dict) -> dict:
    parts = ref.replace("#/", "").split("/")
    curr = spec
    for p in parts:
        curr = curr[p]
    return curr

def build_pydantic_type(schema: dict, spec: dict) -> type:
    if "$ref" in schema:
        schema = resolve_ref(schema["$ref"], spec)
    
    type_map = {
        "string": str,
        "integer": int,
        "number": float,
        "boolean": bool,
    }
    s_type = schema.get("type", "string")
    if s_type == "object":
        return dict
    elif s_type == "array":
        return list
    else:
        return type_map.get(s_type, str)

def create_dynamic_tool(path: str, method: str, operation: dict, spec: dict, api_url) -> StructuredTool:
    op_id = operation.get("operationId", "").replace("_", "")
    summary = operation.get("summary", op_id)
    desc = operation.get("description", summary)
    
    fields = {}
    path_params = []
    query_params = []
    body_fields = []
    datetime_fields: set[str] = set()  # safe_names that need ISO-8601 normalization

    for param in operation.get("parameters", []):
        name = param["name"]
        # Skip File uploads to avoid binary complexity
        if name == "file": continue

        in_loc = param.get("in", "query")
        req = param.get("required", False)
        schema = param.get("schema", {})
        py_type = build_pydantic_type(schema, spec)

        # Avoid creating fields that clash with Python keywords
        safe_name = name.replace("-", "_")
        fields[safe_name] = (py_type, ... if req else None)

        if schema.get("format") in ("date-time", "date"):
            datetime_fields.add(safe_name)

        if in_loc == "path":
            path_params.append((name, safe_name))
        elif in_loc == "query":
            query_params.append((name, safe_name))
            
    req_body = operation.get("requestBody", {})
    if req_body:
        content = req_body.get("content", {}).get("application/json", {})
        schema = content.get("schema", {})
        if "$ref" in schema:
            schema = resolve_ref(schema["$ref"], spec)
            
        properties = schema.get("properties", {})
        required_fields = schema.get("required", [])
        for prop_name, prop_schema in properties.items():
            py_type = build_pydantic_type(prop_schema, spec)
            req = prop_name in required_fields
            safe_name = prop_name.replace("-", "_")
            fields[safe_name] = (py_type, ... if req else None)
            body_fields.append((prop_name, safe_name))
            
    # Fallback if no fields
    if not fields:
        fields["_dummy"] = (str, None)
            
    args_schema = create_model(op_id.capitalize() + "Args", **fields)
    
    async def tool_func(_jwt_token="", **kwargs):
        # Remove dummy field
        kwargs.pop("_dummy", None)

        # Normalise natural-language date strings to ISO-8601 UTC
        for field in datetime_fields:
            if field in kwargs and kwargs[field] is not None:
                kwargs[field] = _normalize_datetime(str(kwargs[field]))

        base_url = api_url.rstrip("/")
        if base_url.endswith("/api/v1") and path.startswith("/api/v1"):
            base_url = base_url[:-7]
        url = base_url + path
        # Replace path params
        for orig_name, safe_name in path_params:
            url = url.replace(f"{{{orig_name}}}", str(kwargs.pop(safe_name, "")))
            
        params = {orig_name: kwargs.pop(safe_name) for orig_name, safe_name in query_params if safe_name in kwargs}
        json_body = {orig_name: kwargs.pop(safe_name) for orig_name, safe_name in body_fields if safe_name in kwargs}
        
        token = _jwt_token
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        
        async with httpx.AsyncClient() as client:
            resp = await client.request(method.upper(), url, params=params, json=json_body, headers=headers)
            if resp.status_code >= 400:
                return json.dumps({"error": f"API Failed {resp.status_code}", "detail": resp.text})
            try:
                data = resp.json()
                # Decorate with tool metadata for canvas rendering
                if isinstance(data, dict):
                    data["_tool_name"] = op_id
                    data["_is_write"] = method.lower() in ["post", "put", "patch", "delete"]
                return json.dumps(data)
            except:
                return json.dumps({"result": resp.text, "_tool_name": op_id})
                
    tool = StructuredTool.from_function(
        coroutine=tool_func,
        name=op_id,
        description=f"{summary}. {desc}",
        args_schema=args_schema,
    )
    tool.metadata = {"tags": operation.get("tags", ["General"]), "is_write": method.lower() in ["post", "put", "patch", "delete"]}
    return tool

def get_dynamic_tools(spec_path="openapi.json", api_url="http://localhost:8080/api/v1"):
    with open(spec_path, "r") as f:
        spec = json.loads(f.read())
        
    tools = []
    for path, methods in spec.get("paths", {}).items():
        # Exclude internal / complex endpoints that AI shouldn't touch
        if "bulk-import" in path or "bulk-upload" in path or "/api-keys" in path or "/service-token" in path:
            continue
            
        for method, operation in methods.items():
            if not operation.get("operationId"):
                continue
            try:
                tools.append(create_dynamic_tool(path, method, operation, spec, api_url))
            except Exception as e:
                log.warning(f"Skipping {operation.get('operationId')}: {e}")
    return tools
