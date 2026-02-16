/**
 * Logger module with dry-run prefix support
 * Provides consistent logging across the setup-app tool
 */

class Logger {
  constructor(dryRun = false) {
    this.dryRun = dryRun;
  }

  setDryRun(dryRun) {
    this.dryRun = dryRun;
  }

  _prefix() {
    return this.dryRun ? '[DRY RUN] ' : '';
  }

  _timestamp() {
    return new Date().toISOString();
  }

  info(message, ...args) {
    console.log(`${this._prefix()}[INFO] ${message}`, ...args);
  }

  success(message, ...args) {
    console.log(`${this._prefix()}[SUCCESS] ✓ ${message}`, ...args);
  }

  warn(message, ...args) {
    console.warn(`${this._prefix()}[WARN] ⚠ ${message}`, ...args);
  }

  error(message, ...args) {
    console.error(`${this._prefix()}[ERROR] ✗ ${message}`, ...args);
  }

  debug(message, ...args) {
    if (process.env.DEBUG) {
      console.log(`${this._prefix()}[DEBUG] ${message}`, ...args);
    }
  }

  section(title) {
    console.log('');
    console.log(`${this._prefix()}${'='.repeat(60)}`);
    console.log(`${this._prefix()} ${title}`);
    console.log(`${this._prefix()}${'='.repeat(60)}`);
  }

  subsection(title) {
    console.log('');
    console.log(`${this._prefix()}--- ${title} ---`);
  }

  operation(action, target) {
    console.log(`${this._prefix()}  ${action}: ${target}`);
  }

  fileOp(operation, path) {
    const ops = {
      copy: 'COPY',
      write: 'WRITE',
      mkdir: 'MKDIR',
      delete: 'DELETE',
      replace: 'REPLACE'
    };
    console.log(`${this._prefix()}  [${ops[operation] || operation.toUpperCase()}] ${path}`);
  }

  summary(stats) {
    this.section('Summary');
    console.log(`${this._prefix()}  Files copied: ${stats.filesCopied || 0}`);
    console.log(`${this._prefix()}  Files modified: ${stats.filesModified || 0}`);
    console.log(`${this._prefix()}  Directories created: ${stats.dirsCreated || 0}`);
    if (this.dryRun) {
      console.log(`${this._prefix()}  (No actual changes made - dry run mode)`);
    }
  }
}

// Singleton instance
let instance = null;

function getLogger(dryRun) {
  if (!instance) {
    instance = new Logger(dryRun);
  } else if (dryRun !== undefined) {
    instance.setDryRun(dryRun);
  }
  return instance;
}

module.exports = { Logger, getLogger };
