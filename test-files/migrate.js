const fs = require('fs');
const path = require('path');

const baseDir = 'src/routes/dashboard/store';
const routes = ['course', 'digital-download', 'event', 'listing', 'meeting', 'service', 'sponsorship', 'webinar'];

routes.forEach(route => {
  const filePath = path.join(baseDir, route, 'index.tsx');
  if (!fs.existsSync(filePath)) return;
  
  let content = fs.readFileSync(filePath, 'utf8');

  // Replace Qwik-City imports
  content = content.replace(/import \{.*?routeLoader\$.*?\} from "@builder\.io\/qwik-city";/g, '');
  content = content.replace(/import \{.*?routeAction\$.*?\} from "@builder\.io\/qwik-city";/g, 'import { useNavigate } from "@builder.io/qwik-city";');
  
  // Replace the Loaders
  content = content.replace(/export const use([a-zA-Z]+)Products = routeLoader\$\([\s\S]*?\}\);/g, '');
  content = content.replace(/export const useStoreProfile = routeLoader\$\([\s\S]*?\}\);/g, '');
  
  // Replace Actions
  content = content.replace(/export const useToggleProductActive = routeAction\$\([\s\S]*?\}\);/g, '');
  content = content.replace(/export const useUpdate([a-zA-Z]+)Product = routeAction\$\([\s\S]*?\}\);/g, '');
  content = content.replace(/export const useCreate([a-zA-Z]+)Product = routeAction\$\([\s\S]*?\}\);/g, '');

  fs.writeFileSync(filePath, content);
});
console.log('Migration script generated');
