import fetch from 'node-fetch';

const API_URL = 'http://localhost:8080/api/v1';

async function seed() {
  console.log('Starting comprehensive seed process...');

  // 1. Login
  const loginRes = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      phone: '+919999999999',
      password: 'admin123',
      tenantCode: 'STH'
    })
  });

  if (!loginRes.ok) {
    throw new Error(`Login failed: ${await loginRes.text()}`);
  }

  const { accessToken, user } = await loginRes.json();
  console.log(`Logged in as ${user.fullName}`);

  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  };

  // 2. Create Projects
  const projects = [
    {
      name: 'Tirumala Heights',
      code: 'TH01',
      city: 'Hyderabad',
      state: 'Telangana',
      status: 'upcoming',
      launchDate: '2026-08-01',
      pricePerSqftMin: 6000,
      pricePerSqftMax: 8000
    },
    {
      name: 'Tirumala Valley',
      code: 'TV01',
      city: 'Hyderabad',
      state: 'Telangana',
      status: 'under_construction',
      launchDate: '2025-01-01',
      possessionDate: '2027-12-01',
      pricePerSqftMin: 5000,
      pricePerSqftMax: 6500
    }
  ];

  const createdProjects = [];
  for (const p of projects) {
    const res = await fetch(`${API_URL}/projects`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(p)
    });
    if (res.ok) {
      const data = await res.json();
      createdProjects.push(data);
      console.log(`Created project: ${data.name} (${data.id})`);
    } else {
      console.warn(`Failed to create project ${p.name}: ${await res.text()}`);
    }
  }

  // 3. Create Leads
  const leads = [
    { fullName: 'Rahul Sharma', phone: '+919876543210', email: 'rahul@example.com', budgetMin: 8000000, budgetMax: 12000000, preferredBhk: '3 BHK' },
    { fullName: 'Priya Desai', phone: '+919876543211', email: 'priya@example.com', budgetMin: 6000000, budgetMax: 8000000, preferredBhk: '2 BHK' },
    { fullName: 'Amit Patel', phone: '+919876543212', email: 'amit@example.com', budgetMin: 15000000, budgetMax: 20000000, preferredBhk: '4 BHK' },
    { fullName: 'Sneha Reddy', phone: '+919876543213', email: 'sneha@example.com', budgetMin: 5000000, budgetMax: 7000000, preferredBhk: '2 BHK' },
    { fullName: 'Vikram Singh', phone: '+919876543214', email: 'vikram@example.com', budgetMin: 10000000, budgetMax: 15000000, preferredBhk: '3 BHK' },
    { fullName: 'Anjali Verma', phone: '+919876543215', email: 'anjali@example.com', budgetMin: 9000000, budgetMax: 11000000, preferredBhk: '3 BHK' },
    { fullName: 'Rajesh Kumar', phone: '+919876543216', email: 'rajesh@example.com', budgetMin: 4000000, budgetMax: 6000000, preferredBhk: '1 BHK' }
  ];

  const createdLeads = [];
  for (let i = 0; i < leads.length; i++) {
    const l = leads[i];
    if (createdProjects.length > 0) {
      l.projectId = createdProjects[i % createdProjects.length].id;
    }
    
    l.assignedToUserId = user.id;
    
    const res = await fetch(`${API_URL}/leads`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        fullName: l.fullName,
        phone: l.phone,
        email: l.email,
        budgetMin: l.budgetMin,
        budgetMax: l.budgetMax,
        preferredBhk: l.preferredBhk,
        projectId: l.projectId,
        assignedToUserId: l.assignedToUserId
      })
    });
    
    if (res.ok) {
      const data = await res.json();
      createdLeads.push(data);
      console.log(`Created lead: ${data.fullName} (${data.id})`);
    } else {
      console.warn(`Failed to create lead ${l.fullName}: ${await res.text()}`);
    }
  }

  // 4. Create Site Visits
  console.log('\nCreating Site Visits...');
  const siteVisits = [
    { lead: createdLeads[0], project: createdProjects[0], date: new Date(Date.now() + 86400000).toISOString() }, // Tomorrow
    { lead: createdLeads[1], project: createdProjects[1], date: new Date(Date.now() + 172800000).toISOString() } // Day after tomorrow
  ];

  for (const sv of siteVisits) {
    if (!sv.lead || !sv.project) continue;
    
    const res = await fetch(`${API_URL}/site-visits`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        leadId: sv.lead.id,
        projectId: sv.project.id,
        scheduledAt: sv.date,
        durationMinutes: 60,
        assignedExecutiveUserId: user.id
      })
    });
    
    if (res.ok) {
      console.log(`Created site visit for ${sv.lead.fullName}`);
    } else {
      console.warn(`Failed to create site visit for ${sv.lead.fullName}: ${await res.text()}`);
    }
  }

  // 5. Create Tasks
  console.log('\nCreating Tasks...');
  const tasks = [
    { lead: createdLeads[2], type: 'followup_call', title: 'Follow up on budget', offset: 3600000 }, // +1 hour
    { lead: createdLeads[3], type: 'followup_whatsapp', title: 'Send brochure', offset: 7200000 }, // +2 hours
    { lead: createdLeads[4], type: 'followup_call', title: 'Check site visit intent', offset: 86400000 } // +1 day
  ];

  for (const t of tasks) {
    if (!t.lead) continue;
    
    const res = await fetch(`${API_URL}/tasks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        leadId: t.lead.id,
        type: t.type,
        title: t.title,
        scheduledFor: new Date(Date.now() + t.offset).toISOString(),
        dueBy: new Date(Date.now() + t.offset + 3600000).toISOString(),
        assignedUserId: user.id
      })
    });
    
    if (res.ok) {
      console.log(`Created task: ${t.title} for ${t.lead.fullName}`);
    } else {
      console.warn(`Failed to create task ${t.title}: ${await res.text()}`);
    }
  }

  console.log('\n✅ Comprehensive Seed process completed successfully!');
}

seed().catch(console.error);
