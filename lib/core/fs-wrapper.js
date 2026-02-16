/**
 * Filesystem wrapper that respects dry-run mode
 * All filesystem operations go through this module
 */

const fs = require('fs');
const path = require('path');
const { getLogger } = require('./logger');

class FSWrapper {
  constructor(dryRun = false) {
    this.dryRun = dryRun;
    this.stats = {
      filesCopied: 0,
      filesModified: 0,
      dirsCreated: 0
    };
  }

  setDryRun(dryRun) {
    this.dryRun = dryRun;
  }

  getStats() {
    return { ...this.stats };
  }

  resetStats() {
    this.stats = {
      filesCopied: 0,
      filesModified: 0,
      dirsCreated: 0
    };
  }

  /**
   * Check if a path exists
   */
  exists(targetPath) {
    return fs.existsSync(targetPath);
  }

  /**
   * Check if path is a directory
   */
  isDirectory(targetPath) {
    return this.exists(targetPath) && fs.statSync(targetPath).isDirectory();
  }

  /**
   * Check if path is a file
   */
  isFile(targetPath) {
    return this.exists(targetPath) && fs.statSync(targetPath).isFile();
  }

  /**
   * Read file contents
   */
  readFile(filePath, encoding = 'utf8') {
    return fs.readFileSync(filePath, encoding);
  }

  /**
   * Read JSON file
   */
  readJson(filePath) {
    const content = this.readFile(filePath);
    return JSON.parse(content);
  }

  /**
   * Create directory recursively
   */
  mkdir(dirPath) {
    const logger = getLogger();
    logger.fileOp('mkdir', dirPath);

    if (!this.dryRun) {
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
        this.stats.dirsCreated++;
      }
    } else {
      this.stats.dirsCreated++;
    }
  }

  /**
   * Write file with content
   */
  writeFile(filePath, content) {
    const logger = getLogger();
    logger.fileOp('write', filePath);

    if (!this.dryRun) {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, content, 'utf8');
      this.stats.filesModified++;
    } else {
      this.stats.filesModified++;
    }
  }

  /**
   * Write JSON file
   */
  writeJson(filePath, data, indent = 2) {
    const content = JSON.stringify(data, null, indent);
    this.writeFile(filePath, content);
  }

  /**
   * Copy a single file
   */
  copyFile(src, dest) {
    const logger = getLogger();
    logger.fileOp('copy', `${src} -> ${dest}`);

    if (!this.dryRun) {
      const dir = path.dirname(dest);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.copyFileSync(src, dest);
      this.stats.filesCopied++;
    } else {
      this.stats.filesCopied++;
    }
  }

  /**
   * Copy directory recursively
   */
  copyDir(src, dest, options = {}) {
    const logger = getLogger();
    const { exclude = [] } = options;

    if (!this.exists(src)) {
      throw new Error(`Source directory does not exist: ${src}`);
    }

    logger.fileOp('copy', `${src} -> ${dest} (recursive)`);

    if (!this.dryRun) {
      this._copyDirRecursive(src, dest, exclude);
    } else {
      // In dry run, count files that would be copied
      this._countFiles(src, exclude);
    }
  }

  _copyDirRecursive(src, dest, exclude) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
      this.stats.dirsCreated++;
    }

    const entries = fs.readdirSync(src, { withFileTypes: true });

    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);

      // Check exclusions
      if (exclude.some(pattern => {
        if (pattern instanceof RegExp) {
          return pattern.test(entry.name);
        }
        return entry.name === pattern;
      })) {
        continue;
      }

      if (entry.isDirectory()) {
        this._copyDirRecursive(srcPath, destPath, exclude);
      } else {
        fs.copyFileSync(srcPath, destPath);
        this.stats.filesCopied++;
      }
    }
  }

  _countFiles(src, exclude) {
    const entries = fs.readdirSync(src, { withFileTypes: true });

    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);

      if (exclude.some(pattern => {
        if (pattern instanceof RegExp) {
          return pattern.test(entry.name);
        }
        return entry.name === pattern;
      })) {
        continue;
      }

      if (entry.isDirectory()) {
        this.stats.dirsCreated++;
        this._countFiles(srcPath, exclude);
      } else {
        this.stats.filesCopied++;
      }
    }
  }

  /**
   * Delete file or directory
   */
  delete(targetPath) {
    const logger = getLogger();
    logger.fileOp('delete', targetPath);

    if (!this.dryRun) {
      if (fs.existsSync(targetPath)) {
        const stat = fs.statSync(targetPath);
        if (stat.isDirectory()) {
          fs.rmSync(targetPath, { recursive: true, force: true });
        } else {
          fs.unlinkSync(targetPath);
        }
      }
    }
  }

  /**
   * Replace text in file
   */
  replaceInFile(filePath, search, replace, options = {}) {
    const logger = getLogger();
    const { all = false } = options;

    logger.fileOp('replace', `${filePath} (${search} -> ${replace})`);

    if (!this.dryRun) {
      let content = fs.readFileSync(filePath, 'utf8');
      
      if (search instanceof RegExp) {
        content = content.replace(search, replace);
      } else if (all) {
        content = content.split(search).join(replace);
      } else {
        content = content.replace(search, replace);
      }
      
      fs.writeFileSync(filePath, content, 'utf8');
      this.stats.filesModified++;
    } else {
      this.stats.filesModified++;
    }
  }

  /**
   * Replace multiple patterns in file
   */
  replaceMultipleInFile(filePath, replacements) {
    const logger = getLogger();
    logger.fileOp('replace', `${filePath} (${replacements.length} replacements)`);

    if (!this.dryRun) {
      let content = fs.readFileSync(filePath, 'utf8');
      
      for (const { search, replace, all = false } of replacements) {
        if (search instanceof RegExp) {
          content = content.replace(search, replace);
        } else if (all) {
          content = content.split(search).join(replace);
        } else {
          content = content.replace(search, replace);
        }
      }
      
      fs.writeFileSync(filePath, content, 'utf8');
      this.stats.filesModified++;
    } else {
      this.stats.filesModified++;
    }
  }

  /**
   * List directory contents
   */
  listDir(dirPath, options = {}) {
    const { recursive = false, filesOnly = false, dirsOnly = false } = options;
    
    if (!this.exists(dirPath)) {
      return [];
    }

    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    let results = [];

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      
      if (filesOnly && entry.isDirectory()) continue;
      if (dirsOnly && !entry.isDirectory()) continue;

      results.push({
        name: entry.name,
        path: fullPath,
        isDirectory: entry.isDirectory()
      });

      if (recursive && entry.isDirectory()) {
        results = results.concat(this.listDir(fullPath, options));
      }
    }

    return results;
  }

  /**
   * Rename file or directory
   */
  rename(oldPath, newPath) {
    const logger = getLogger();
    logger.fileOp('rename', `${oldPath} -> ${newPath}`);

    if (!this.dryRun) {
      const dir = path.dirname(newPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.renameSync(oldPath, newPath);
    }
  }
}

// Singleton instance
let instance = null;

function getFSWrapper(dryRun) {
  if (!instance) {
    instance = new FSWrapper(dryRun);
  } else if (dryRun !== undefined) {
    instance.setDryRun(dryRun);
  }
  return instance;
}

module.exports = { FSWrapper, getFSWrapper };
