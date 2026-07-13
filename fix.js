const fs = require('fs');
const files = [
  'src/components/crm/InboxCompose.tsx',
  'src/components/crm/InboxMessageBubble.tsx',
  'src/components/crm/InboxSidebar.tsx',
  'src/components/crm/InboxThread.tsx',
  'src/routes/dashboard/crm/[id]/index.tsx',
  'src/routes/dashboard/crm/analytics/index.tsx',
  'src/routes/dashboard/crm/deals/index.tsx',
  'src/routes/dashboard/crm/tasks/index.tsx'
];

files.forEach(f => {
  if (fs.existsSync(f)) {
    let content = fs.readFileSync(f, 'utf8');
    content = content.replace(/\\`/g, '`').replace(/\\\$/g, '$');
    fs.writeFileSync(f, content);
    console.log('Fixed', f);
  }
});
