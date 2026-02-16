/**
 * Configuration loader and parser
 * Loads config.json and provides typed access to configuration
 */

const path = require('path');
const { getFSWrapper } = require('./fs-wrapper');
const { isGitUrl, cloneRepository } = require('./git-clone');
const { getLogger } = require('./logger');

class ConfigLoader {
  constructor(configPath) {
    this.configPath = configPath;
    this.config = null;
    this.basePath = path.dirname(configPath);
    this.clonedDirectories = []; // Track cloned directories for cleanup
    this.dryRun = false;
  }

  /**
   * Set dry run mode
   */
  setDryRun(dryRun) {
    this.dryRun = dryRun;
  }

  /**
   * Resolve a config value that may reference an environment variable
   * Supports ENV:VARIABLE_NAME format
   */
  resolveEnvValue(value) {
    if (!value || typeof value !== 'string') {
      return value;
    }
    if (value.startsWith('ENV:')) {
      const envVar = value.slice(4);
      const envValue = process.env[envVar];
      if (!envValue) {
        throw new Error(`Environment variable ${envVar} is not set`);
      }
      return envValue;
    }
    return value;
  }

  /**
   * Get all cloned directories (for cleanup)
   */
  getClonedDirectories() {
    return this.clonedDirectories;
  }

  /**
   * Load configuration from file
   */
  load() {
    const fs = getFSWrapper();
    
    if (!fs.exists(this.configPath)) {
      throw new Error(`Configuration file not found: ${this.configPath}`);
    }

    try {
      this.config = fs.readJson(this.configPath);
    } catch (error) {
      throw new Error(`Failed to parse configuration file: ${error.message}`);
    }

    return this.config;
  }

  /**
   * Get the loaded configuration
   */
  getConfig() {
    if (!this.config) {
      this.load();
    }
    return this.config;
  }

  /**
   * Get meta configuration
   */
  getMeta() {
    return this.getConfig().meta || {};
  }

  /**
   * Get flavors array
   */
  getFlavors() {
    return this.getConfig().flavors || ['dev', 'stage', 'prod'];
  }

  /**
   * Get common configuration
   */
  getCommon() {
    return this.getConfig().common || {};
  }

  /**
   * Get Flutter configuration
   */
  getFlutter() {
    return this.getConfig().flutter || { enabled: false };
  }

  /**
   * Get React Native configuration
   */
  getReactNative() {
    return this.getConfig().reactNative || { enabled: false };
  }

  /**
   * Check if Flutter is enabled
   */
  isFlutterEnabled() {
    return this.getFlutter().enabled === true;
  }

  /**
   * Check if React Native is enabled
   */
  isReactNativeEnabled() {
    return this.getReactNative().enabled === true;
  }

  /**
   * Get output directory for Flutter
   * Structure: output/flutter/<projectName>
   */
  getFlutterOutputDir() {
    const meta = this.getMeta();
    const projectName = meta.projectName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    return path.join(this.basePath, meta.outputDirectory, 'flutter', projectName);
  }

  /**
   * Get output directory for React Native
   * Structure: output/rn/<projectName>
   */
  getReactNativeOutputDir() {
    const meta = this.getMeta();
    const projectName = meta.projectName.toLowerCase().replace(/[^a-z0-9]/g, '_');
    return path.join(this.basePath, meta.outputDirectory, 'rn', projectName);
  }

  /**
   * Get base architecture path for Flutter
   * If baseArchPath is a git URL, clones it and returns the cloned path
   */
  getFlutterBaseArchPath() {
    const flutter = this.getFlutter();
    const baseArchPath = flutter.baseArchPath || 'basearch_flutter';
    
    // Check if it's a git URL
    if (isGitUrl(baseArchPath)) {
      const logger = getLogger(this.dryRun);
      logger.info('Detected git URL for Flutter base architecture');
      
      // Check if we already cloned this URL
      const existingClone = this.clonedDirectories.find(
        clone => clone.url === baseArchPath && clone.type === 'flutter'
      );
      
      if (existingClone) {
        logger.info(`Using existing clone: ${existingClone.path}`);
        return existingClone.path;
      }
      
      // Clone the repository
      // If credentials are embedded in URL (username:token@host), use them directly
      // Otherwise, try to get from separate config fields or environment variables
      const branch = flutter.baseArchBranch || null;
      let username = null;
      let password = null;
      
      // Check if credentials are already embedded in HTTPS URL (format: https://user:pass@host)
      const hasEmbeddedCredentials = baseArchPath.startsWith('https://') && 
                                     baseArchPath.includes('@') && 
                                     baseArchPath.match(/https:\/\/[^:]+:[^@]+@/);
      
      // Only use separate username/password if credentials are NOT already in URL
      if (!hasEmbeddedCredentials) {
        username = this.resolveEnvValue(flutter.baseArchUsername) || null;
        password = this.resolveEnvValue(flutter.baseArchPassword) || null;
      }
      
      // Clone to a folder named 'basearch_flutter' so the script can find it
      // The script expects: basearch_flutter/base_project_flutter/
      const clonedPath = cloneRepository(baseArchPath, branch, this.dryRun, username, password, 'basearch_flutter');
      
      // Track for cleanup
      this.clonedDirectories.push({
        url: baseArchPath,
        path: clonedPath,
        type: 'flutter'
      });
      
      return clonedPath;
    }
    
    // Return local path
    return path.join(this.basePath, baseArchPath);
  }

  /**
   * Get resource path for Flutter
   */
  getFlutterResourcePath() {
    const flutter = this.getFlutter();
    return path.join(this.basePath, flutter.resourcePath || 'res_flutter');
  }

  /**
   * Get base architecture path for React Native
   * If baseArchPath is a git URL, clones it and returns the cloned path
   */
  getReactNativeBaseArchPath() {
    const rn = this.getReactNative();
    const baseArchPath = rn.baseArchPath || 'basearch_rn';
    
    // Check if it's a git URL
    if (isGitUrl(baseArchPath)) {
      const logger = getLogger(this.dryRun);
      logger.info('Detected git URL for React Native base architecture');
      
      // Check if we already cloned this URL
      const existingClone = this.clonedDirectories.find(
        clone => clone.url === baseArchPath && clone.type === 'react-native'
      );
      
      if (existingClone) {
        logger.info(`Using existing clone: ${existingClone.path}`);
        return existingClone.path;
      }
      
      // Clone the repository
      // If credentials are embedded in URL (username:token@host), use them directly
      // Otherwise, try to get from separate config fields or environment variables
      const branch = rn.baseArchBranch || null;
      let username = null;
      let password = null;
      
      // Check if credentials are already embedded in HTTPS URL (format: https://user:pass@host)
      const hasEmbeddedCredentials = baseArchPath.startsWith('https://') && 
                                     baseArchPath.includes('@') && 
                                     baseArchPath.match(/https:\/\/[^:]+:[^@]+@/);
      
      // Only use separate username/password if credentials are NOT already in URL
      if (!hasEmbeddedCredentials) {
        username = this.resolveEnvValue(rn.baseArchUsername) || null;
        password = this.resolveEnvValue(rn.baseArchPassword) || null;
      }
      
      // Clone to a folder named 'basearch_rn' so the script can find it
      // The script expects: basearch_rn/ (directly, no subfolder)
      const clonedPath = cloneRepository(baseArchPath, branch, this.dryRun, username, password, 'basearch_rn');
      
      // Track for cleanup
      this.clonedDirectories.push({
        url: baseArchPath,
        path: clonedPath,
        type: 'react-native'
      });
      
      return clonedPath;
    }
    
    // Return local path
    return path.join(this.basePath, baseArchPath);
  }

  /**
   * Get resource path for React Native
   */
  getReactNativeResourcePath() {
    const rn = this.getReactNative();
    return path.join(this.basePath, rn.resourcePath || 'res_rn');
  }

  /**
   * Resolve a path relative to config base path
   */
  resolvePath(relativePath) {
    return path.join(this.basePath, relativePath);
  }

  /**
   * Get app display name for a flavor
   */
  getAppDisplayName(flavor) {
    const common = this.getCommon();
    return common.appDisplayName?.[flavor] || common.appDisplayName?.prod || 'App';
  }

  /**
   * Get Flutter application ID for a flavor
   */
  getFlutterApplicationId(flavor) {
    const flutter = this.getFlutter();
    const baseId = flutter.android?.baseApplicationId || 'com.example.app';
    const suffix = flutter.android?.flavorSuffix?.[flavor] || '';
    return baseId + suffix;
  }

  /**
   * Get Flutter bundle identifier for a flavor
   */
  getFlutterBundleId(flavor) {
    const flutter = this.getFlutter();
    const baseId = flutter.ios?.baseBundleId || 'com.example.app';
    const suffix = flutter.ios?.flavorSuffix?.[flavor] || '';
    return baseId + suffix;
  }

  /**
   * Get React Native application ID for a flavor
   */
  getReactNativeApplicationId(flavor) {
    const rn = this.getReactNative();
    const baseId = rn.android?.baseApplicationId || 'com.example.app';
    const suffix = rn.android?.flavorSuffix?.[flavor] || '';
    return baseId + suffix;
  }

  /**
   * Get React Native bundle identifier for a flavor
   */
  getReactNativeBundleId(flavor) {
    const rn = this.getReactNative();
    const baseId = rn.ios?.baseBundleId || 'com.example.app';
    const suffix = rn.ios?.flavorSuffix?.[flavor] || '';
    return baseId + suffix;
  }

  /**
   * Get signing configuration
   */
  getSigning() {
    return this.getConfig().signing || {};
  }

  /**
   * Get Flutter signing config for a flavor
   */
  getFlutterSigningConfig(flavor) {
    const flutter = this.getFlutter();
    return flutter.signing?.android?.[flavor] || null;
  }

  /**
   * Get React Native signing config for a flavor
   */
  getReactNativeSigningConfig(flavor) {
    const rn = this.getReactNative();
    return rn.signing?.android?.[flavor] || null;
  }
}

module.exports = { ConfigLoader };
