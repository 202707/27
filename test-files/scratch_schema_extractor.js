const fs = require('fs');
const schema = fs.readFileSync('businesskit-web/src/db/schema.ts', 'utf8');

const tables = ['sessions', 'categories', 'subscribers', 'plans', 'subscriptions', 'customDomains', 'users', 'teams', 'teamMembers', 'teamInvites', 'teamActivityLog', 'payoutAccounts'];

for (const table of tables) {
    const regex = new RegExp(`export const ${table} = sqliteTable\\(.*?\\);`, 's');
    const match = schema.match(regex);
    if (match) {
        console.log(match[0]);
        console.log("\n");
    }
}
