const fs = require('fs');
const path = require('path');

const excludeDirs = ['node_modules', '.expo', 'dist', 'build', '.git', 'scripts'];

function processFile(filePath) {
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    const original = content;
    
    // Remove console.log and console.info lines
    content = content.replace(/^.*console\.log\(.*\);?\s*$/gm, '');
    content = content.replace(/^.*console\.info\(.*\);?\s*$/gm, '');
    
    // Clean up excessive newlines
    content = content.replace(/\n{3,}/g, '\n\n');
    
    if (content !== original) {
      fs.writeFileSync(filePath, content);
      return 1;
    }
    return 0;
  } catch (e) {
    return 0;
  }
}

function walk(dir) {
  let count = 0;
  try {
    const items = fs.readdirSync(dir);
    for (const item of items) {
      if (excludeDirs.includes(item)) continue;
      
      const fullPath = path.join(dir, item);
      const stat = fs.statSync(fullPath);
      
      if (stat.isDirectory()) {
        count += walk(fullPath);
      } else if (/\.(tsx?|jsx?)$/.test(item)) {
        count += processFile(fullPath);
      }
    }
  } catch (e) {}
  return count;
}

const count = walk(path.join(__dirname, '..'));
process.stdout.write(`Done! Modified ${count} files.\n`);
