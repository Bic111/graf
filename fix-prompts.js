// Pomocniczy skrypt do naprawy prompts.ts
const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src', 'ai', 'prompts.ts');
let content = fs.readFileSync(filePath, 'utf-8');

// Popraw linie które zaczynają się od "AI:" bez wcięcia
content = content.replace(/^AI: /gm, '  AI: ');
// Popraw też linie "AI →" bez wcięcia
content = content.replace(/^AI → /gm, '  AI → ');

fs.writeFileSync(filePath, content);
console.log('Naprawiono prompts.ts');
