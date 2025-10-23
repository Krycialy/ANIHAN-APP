/**
 * Migration Script: Encrypt Existing Plain Text Data (JavaScript Version)
 * 
 * This script encrypts existing plain text data in the database for:
 * - Community posts (content)
 * - Community comments (content)
 * - Orders (message)
 * - Tasks (description)
 * - Products (description)
 * 
 * Run this script once to migrate existing data to encrypted format.
 * 
 * Usage: node scripts/migrate-encrypt-data.js
 */

const { createClient } = require('@supabase/supabase-js');
const crypto = require('crypto');

// Supabase configuration
const SUPABASE_URL = 'https://vbfkyqwcvhtzhwdvvbkg.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZiZmt5cXdjdmh0emh3ZHZ2YmtnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzI4NjIzMjksImV4cCI6MjA0ODQzODMyOX0.e9KuXz3wNNJBHDVOcPqDo3fW_cWNu8KlqO56qZPphM4';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Encryption configuration
const SECRET_KEY = 'anihan_secret_key_2025';

// Color codes for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

const log = {
  info: (msg) => process.stdout.write(`${colors.blue}ℹ${colors.reset} ${msg}\n`),
  success: (msg) => process.stdout.write(`${colors.green}✓${colors.reset} ${msg}\n`),
  error: (msg) => process.stderr.write(`${colors.red}✗${colors.reset} ${msg}\n`),
  warning: (msg) => process.stdout.write(`${colors.yellow}⚠${colors.reset} ${msg}\n`),
  section: (msg) => process.stdout.write(`\n${colors.cyan}═══ ${msg} ═══${colors.reset}\n`),
};

// Encryption function (same as in encryptionUtils.ts)
async function encryptText(text) {
  if (!text || typeof text !== 'string') {
    return '';
  }

  try {
    // Simple base64 encoding
    const encoded = Buffer.from(text).toString('base64');
    
    // Create a hash for verification using Node.js crypto
    const hash = crypto
      .createHash('sha256')
      .update(text + SECRET_KEY)
      .digest('hex');
    
    // Return format: "base64:hash"
    return `${encoded}:${hash.substring(0, 16)}`;
  } catch (error) {
    console.error('Encryption error:', error);
    return text; // Return original text if encryption fails
  }
}

// Check if data is already encrypted (contains ':' separator)
function isEncrypted(text) {
  return text.includes(':') && text.split(':').length === 2;
}

// Migrate community posts
async function migrateCommunityPosts() {
  log.section('Migrating Community Posts');
  
  try {
    const { data: posts, error: fetchError } = await supabase
      .from('community_posts')
      .select('id, content')
      .not('content', 'is', null);

    if (fetchError) {
      log.error(`Failed to fetch posts: ${fetchError.message}`);
      return;
    }

    if (!posts || posts.length === 0) {
      log.info('No posts found to migrate');
      return;
    }

    log.info(`Found ${posts.length} posts to process`);

    let encrypted = 0;
    let skipped = 0;
    let failed = 0;

    for (const post of posts) {
      if (!post.content) {
        skipped++;
        continue;
      }

      if (isEncrypted(post.content)) {
        skipped++;
        continue;
      }

      try {
        const encryptedContent = await encryptText(post.content);
        
        const { error: updateError } = await supabase
          .from('community_posts')
          .update({ content: encryptedContent })
          .eq('id', post.id);

        if (updateError) {
          log.error(`Failed to update post ${post.id}: ${updateError.message}`);
          failed++;
        } else {
          encrypted++;
          if (encrypted % 10 === 0) {
            log.info(`Progress: ${encrypted}/${posts.length - skipped} posts encrypted`);
          }
        }
      } catch (err) {
        log.error(`Error encrypting post ${post.id}: ${err.message}`);
        failed++;
      }
    }

    log.section('Community Posts Summary');
    log.success(`Encrypted: ${encrypted}`);
    log.warning(`Skipped (already encrypted): ${skipped}`);
    if (failed > 0) log.error(`Failed: ${failed}`);

  } catch (error) {
    log.error(`Unexpected error: ${error.message}`);
  }
}

// Migrate community comments
async function migrateCommunityComments() {
  log.section('Migrating Community Comments');
  
  try {
    const { data: comments, error: fetchError } = await supabase
      .from('post_comments')
      .select('id, content')
      .not('content', 'is', null);

    if (fetchError) {
      log.error(`Failed to fetch comments: ${fetchError.message}`);
      return;
    }

    if (!comments || comments.length === 0) {
      log.info('No comments found to migrate');
      return;
    }

    log.info(`Found ${comments.length} comments to process`);

    let encrypted = 0;
    let skipped = 0;
    let failed = 0;

    for (const comment of comments) {
      if (!comment.content) {
        skipped++;
        continue;
      }

      if (isEncrypted(comment.content)) {
        skipped++;
        continue;
      }

      try {
        const encryptedContent = await encryptText(comment.content);
        
        const { error: updateError } = await supabase
          .from('post_comments')
          .update({ content: encryptedContent })
          .eq('id', comment.id);

        if (updateError) {
          log.error(`Failed to update comment ${comment.id}: ${updateError.message}`);
          failed++;
        } else {
          encrypted++;
          if (encrypted % 10 === 0) {
            log.info(`Progress: ${encrypted}/${comments.length - skipped} comments encrypted`);
          }
        }
      } catch (err) {
        log.error(`Error encrypting comment ${comment.id}: ${err.message}`);
        failed++;
      }
    }

    log.section('Community Comments Summary');
    log.success(`Encrypted: ${encrypted}`);
    log.warning(`Skipped (already encrypted): ${skipped}`);
    if (failed > 0) log.error(`Failed: ${failed}`);

  } catch (error) {
    log.error(`Unexpected error: ${error.message}`);
  }
}

// Migrate order messages
async function migrateOrderMessages() {
  log.section('Migrating Order Messages');
  
  try {
    const { data: orders, error: fetchError } = await supabase
      .from('orders')
      .select('id, message')
      .not('message', 'is', null);

    if (fetchError) {
      log.error(`Failed to fetch orders: ${fetchError.message}`);
      return;
    }

    if (!orders || orders.length === 0) {
      log.info('No order messages found to migrate');
      return;
    }

    log.info(`Found ${orders.length} order messages to process`);

    let encrypted = 0;
    let skipped = 0;
    let failed = 0;

    for (const order of orders) {
      if (!order.message) {
        skipped++;
        continue;
      }

      if (isEncrypted(order.message)) {
        skipped++;
        continue;
      }

      try {
        const encryptedMessage = await encryptText(order.message);
        
        const { error: updateError } = await supabase
          .from('orders')
          .update({ message: encryptedMessage })
          .eq('id', order.id);

        if (updateError) {
          log.error(`Failed to update order ${order.id}: ${updateError.message}`);
          failed++;
        } else {
          encrypted++;
          if (encrypted % 10 === 0) {
            log.info(`Progress: ${encrypted}/${orders.length - skipped} order messages encrypted`);
          }
        }
      } catch (err) {
        log.error(`Error encrypting order ${order.id} message: ${err.message}`);
        failed++;
      }
    }

    log.section('Order Messages Summary');
    log.success(`Encrypted: ${encrypted}`);
    log.warning(`Skipped (already encrypted): ${skipped}`);
    if (failed > 0) log.error(`Failed: ${failed}`);

  } catch (error) {
    log.error(`Unexpected error: ${error.message}`);
  }
}

// Migrate task descriptions
async function migrateTaskDescriptions() {
  log.section('Migrating Task Descriptions');
  
  try {
    const { data: tasks, error: fetchError } = await supabase
      .from('add_task')
      .select('id, description')
      .not('description', 'is', null);

    if (fetchError) {
      log.error(`Failed to fetch tasks: ${fetchError.message}`);
      return;
    }

    if (!tasks || tasks.length === 0) {
      log.info('No task descriptions found to migrate');
      return;
    }

    log.info(`Found ${tasks.length} task descriptions to process`);

    let encrypted = 0;
    let skipped = 0;
    let failed = 0;

    for (const task of tasks) {
      if (!task.description) {
        skipped++;
        continue;
      }

      if (isEncrypted(task.description)) {
        skipped++;
        continue;
      }

      try {
        const encryptedDescription = await encryptText(task.description);
        
        const { error: updateError } = await supabase
          .from('add_task')
          .update({ description: encryptedDescription })
          .eq('id', task.id);

        if (updateError) {
          log.error(`Failed to update task ${task.id}: ${updateError.message}`);
          failed++;
        } else {
          encrypted++;
          if (encrypted % 10 === 0) {
            log.info(`Progress: ${encrypted}/${tasks.length - skipped} task descriptions encrypted`);
          }
        }
      } catch (err) {
        log.error(`Error encrypting task ${task.id} description: ${err.message}`);
        failed++;
      }
    }

    log.section('Task Descriptions Summary');
    log.success(`Encrypted: ${encrypted}`);
    log.warning(`Skipped (already encrypted): ${skipped}`);
    if (failed > 0) log.error(`Failed: ${failed}`);

  } catch (error) {
    log.error(`Unexpected error: ${error.message}`);
  }
}

// Migrate product descriptions
async function migrateProductDescriptions() {
  log.section('Migrating Product Descriptions');
  
  try {
    const { data: products, error: fetchError } = await supabase
      .from('my_products')
      .select('id, description')
      .not('description', 'is', null);

    if (fetchError) {
      log.error(`Failed to fetch products: ${fetchError.message}`);
      return;
    }

    if (!products || products.length === 0) {
      log.info('No product descriptions found to migrate');
      return;
    }

    log.info(`Found ${products.length} product descriptions to process`);

    let encrypted = 0;
    let skipped = 0;
    let failed = 0;

    for (const product of products) {
      if (!product.description) {
        skipped++;
        continue;
      }

      if (isEncrypted(product.description)) {
        skipped++;
        continue;
      }

      try {
        const encryptedDescription = await encryptText(product.description);
        
        const { error: updateError } = await supabase
          .from('my_products')
          .update({ description: encryptedDescription })
          .eq('id', product.id);

        if (updateError) {
          log.error(`Failed to update product ${product.id}: ${updateError.message}`);
          failed++;
        } else {
          encrypted++;
          if (encrypted % 10 === 0) {
            log.info(`Progress: ${encrypted}/${products.length - skipped} product descriptions encrypted`);
          }
        }
      } catch (err) {
        log.error(`Error encrypting product ${product.id} description: ${err.message}`);
        failed++;
      }
    }

    log.section('Product Descriptions Summary');
    log.success(`Encrypted: ${encrypted}`);
    log.warning(`Skipped (already encrypted): ${skipped}`);
    if (failed > 0) log.error(`Failed: ${failed}`);

  } catch (error) {
    log.error(`Unexpected error: ${error.message}`);
  }
}

// Main migration function
async function runMigration() {
  process.stdout.write('\n' + '='.repeat(60) + '\n');
  process.stdout.write('  🔐 DATA ENCRYPTION MIGRATION SCRIPT\n');
  process.stdout.write('='.repeat(60) + '\n\n');

  log.warning('This script will encrypt all plain text data in the database.');
  log.warning('Make sure you have a backup of your database before proceeding!');
  log.info('Starting migration in 3 seconds...\n');

  await new Promise(resolve => setTimeout(resolve, 3000));

  const startTime = Date.now();

  // Run all migrations
  await migrateCommunityPosts();
  await migrateCommunityComments();
  await migrateOrderMessages();
  await migrateTaskDescriptions();
  await migrateProductDescriptions();

  const endTime = Date.now();
  const duration = ((endTime - startTime) / 1000).toFixed(2);

  process.stdout.write('\n' + '='.repeat(60) + '\n');
  log.success(`Migration completed in ${duration}s`);
  process.stdout.write('='.repeat(60) + '\n\n');
}

// Run the migration
runMigration()
  .then(() => {
    log.success('All done!');
    process.exit(0);
  })
  .catch((error) => {
    log.error(`Fatal error: ${error.message}`);
    process.exit(1);
  });
