const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'frontend/src/components/speed/speed-copilot.tsx');
let content = fs.readFileSync(filePath, 'utf-8');

const startStr = "export function SpeedCopilot() {";
const startIdx = content.indexOf(startStr);

if (startIdx === -1) {
    console.error("Could not find SpeedCopilot");
    process.exit(1);
}

const newImpl = `export function SpeedCopilot() {
  'use no memo';
  const { user } = useAuthStore();
  const router = useRouter();

  const allowed = ALLOWED_ROLES.includes((user?.role ?? '') as (typeof ALLOWED_ROLES)[number]);

  const [status, setStatus] = useState<SpeedStatus>('asleep');
  const [transcript, setTranscript] = useState('');
  const [canvas, setCanvas] = useState<CanvasPayload | null>(null);
  const [showDisclosure, setShowDisclosure] = useState(false);
  const [analysisText, setAnalysisText] = useState<string | null>(null);

  const vapi = useRef<any>(null);

  const showCanvas = useCallback((payload: CanvasPayload) => {
    setCanvas(payload);
  }, []);

  const dismissCanvas = useCallback(() => {
    setCanvas(null);
  }, []);

  // ── Picovoice Porcupine (Wake Word) ────────────────────────────────────
  const { keywordDetection, start: startPorcupine, stop: stopPorcupine } = usePorcupine();
  const { start: startVoiceProcessor } = useWebVoiceProcessor();

  useEffect(() => {
    if (!allowed) return;
    
    // Initialize Vapi
    const vapiKey = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
    if (vapiKey) {
      vapi.current = new Vapi(vapiKey);
      
      vapi.current.on('call-start', () => setStatus('listening'));
      vapi.current.on('call-end', () => setStatus('asleep'));
      vapi.current.on('speech-start', () => setStatus('speaking'));
      vapi.current.on('speech-end', () => setStatus('listening'));
      
      vapi.current.on('message', (message: any) => {
        if (message.type === 'transcript' && message.transcriptType === 'final') {
          setTranscript(message.transcript);
          setStatus('thinking');
        } else if (message.type === 'tool-calls') {
          const toolCall = message.toolWithToolCallList[0];
          if (toolCall.toolCall.function.name === 'generate_dashboard') {
            const query = JSON.parse(toolCall.toolCall.function.arguments).query;
            
            fetch('/api/speed/dashboard', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ query, crmData: {} })
            }).then(r => r.json()).then(data => {
              showCanvas(data);
              vapi.current.send({
                type: 'tool-call-result',
                toolCallId: toolCall.toolCall.id,
                result: "Dashboard generated successfully."
              });
            });
          }
        }
      });
    }

    const picovoiceKey = process.env.NEXT_PUBLIC_PICOVOICE_ACCESS_KEY;
    if (picovoiceKey) {
      try {
        startVoiceProcessor();
      } catch (e) {
        console.error('Porcupine start error', e);
      }
    }
  }, [allowed, showCanvas]);

  useEffect(() => {
    if (keywordDetection !== null) {
      if (vapi.current) {
        vapi.current.start(process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID || '');
      }
    }
  }, [keywordDetection]);

  if (!allowed) return null;

  const isActive = status === 'listening' || status === 'thinking' || status === 'speaking';
  const cfg = isActive ? ORB[status as keyof typeof ORB] : null;

  return (
    <>
      <AnimatePresence>
        {canvas && (
          <SpeedCanvas
            canvas={canvas}
            onDismiss={dismissCanvas}
            onNavigate={(href) => router.push(href)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isActive && cfg && (
          <motion.div
            key="speed-active"
            initial={{ opacity: 0, y: 60, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 60, scale: 0.85 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            className="fixed bottom-8 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-5"
          >
            <AnimatePresence mode="wait">
              {transcript && status === 'thinking' && (
                <motion.div
                  key="transcript"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.15 }}
                  className="max-w-xs rounded-full border border-white/10 bg-black/60 px-4 py-1.5 text-center shadow-xl backdrop-blur-xl"
                >
                  <p className="text-xs text-white/40">{transcript}</p>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="relative flex items-center justify-center">
              {[0, 1].map((i) => (
                <motion.span
                  key={\`ring-\${i}\`}
                  className="absolute rounded-full"
                  style={{
                    width: 120 + i * 40,
                    height: 120 + i * 40,
                    background: \`radial-gradient(circle, \${cfg.blobs[0]}15, transparent 70%)\`,
                    border: \`1px solid \${cfg.blobs[0]}20\`,
                  }}
                  animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.1, 0.6] }}
                  transition={{
                    duration: 3,
                    repeat: Infinity,
                    delay: i * 0.5,
                    ease: 'easeInOut',
                  }}
                />
              ))}

              <motion.div
                className="relative z-10 h-[100px] w-[100px] overflow-hidden rounded-full border border-white/20 bg-black/40 backdrop-blur-xl"
                style={{ boxShadow: \`inset 0 0 20px rgba(255,255,255,0.15), \${cfg.glow}\` }}
                animate={
                  status === 'thinking'
                    ? { scale: [1, 1.05, 1], rotate: 360 }
                    : status === 'listening'
                      ? { scale: [1, 1.1, 1] }
                      : { scale: [1, 1.03, 1] }
                }
                transition={
                  status === 'thinking'
                    ? { duration: 4, repeat: Infinity, ease: 'linear' }
                    : { duration: 1.5, repeat: Infinity, ease: 'easeInOut' }
                }
              >
                {cfg.blobs.map((color, i) => {
                  const isEven = i % 2 === 0;
                  return (
                    <motion.div
                      key={\`blob-\${i}\`}
                      className="absolute rounded-full mix-blend-screen blur-[12px]"
                      style={{ background: color, width: '75%', height: '75%' }}
                      animate={{
                        x: isEven ? ['-30%', '30%', '-30%'] : ['30%', '-30%', '30%'],
                        y: i < 2 ? ['-30%', '30%', '-30%'] : ['30%', '-30%', '30%'],
                        scale: [1, 1.4, 1],
                      }}
                      transition={{ duration: 3 + i, repeat: Infinity, ease: 'easeInOut', delay: i * 0.4 }}
                    />
                  );
                })}
                <div className="absolute inset-0 z-20 rounded-full bg-gradient-to-br from-white/30 via-transparent to-transparent" />
              </motion.div>
            </div>

            <motion.span
              className="text-[10px] font-semibold tracking-[0.25em] text-white/40 uppercase"
              animate={{ opacity: [0.4, 0.9, 0.4] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              {cfg.label}
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
`;

const imports = `import Vapi from '@vapi-ai/web';
import { useWebVoiceProcessor } from '@picovoice/web-voice-processor';
import { usePorcupine } from '@picovoice/porcupine-react';
`;

content = imports + content.substring(0, startIdx) + newImpl;

fs.writeFileSync(filePath, content);
console.log("Updated successfully");
