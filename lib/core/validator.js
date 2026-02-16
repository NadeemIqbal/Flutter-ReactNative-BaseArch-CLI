/**
 * Configuration and folder structure validator
 * Implements fail-fast validation for all required resources
 */

const path = require('path');
const { getFSWrapper } = require('./fs-wrapper');
const { getLogger } = require('./logger');
const { isGitUrl } = require('./git-clone');

class Validator {
  constructor(configLoader) {
    this.configLoader = configLoader;
    this.errors = [];
    this.warnings = [];
  }

  /**
   * Run all validations
   * Returns true if valid, throws error if invalid
   */
  validate() {
    const logger = getLogger();
    logger.subsection('Validating Configuration');

    this.errors = [];
    this.warnings = [];

    // Validate config structure
    this.validateConfigStructure();

    // Validate Flutter if enabled
    if (this.configLoader.isFlutterEnabled()) {
      this.validateFlutter();
    }

    // Validate React Native if enabled
    if (this.configLoader.isReactNativeEnabled()) {
      this.validateReactNative();
    }

    // Report results
    if (this.warnings.length > 0) {
      for (const warning of this.warnings) {
        logger.warn(warning);
      }
    }

    if (this.errors.length > 0) {
      for (const error of this.errors) {
        logger.error(error);
      }
      throw new Error(`Validation failed with ${this.errors.length} error(s)`);
    }

    logger.success('Configuration validation passed');
    return true;
  }

  /**
   * Validate basic config structure
   */
  validateConfigStructure() {
    const config = this.configLoader.getConfig();

    // Required top-level fields
    if (!config.meta) {
      this.errors.push('Missing required field: meta');
    } else {
      if (!config.meta.projectName) {
        this.errors.push('Missing required field: meta.projectName');
      }
      if (!config.meta.outputDirectory) {
        this.errors.push('Missing required field: meta.outputDirectory');
      }
    }

    if (!config.flavors || !Array.isArray(config.flavors) || config.flavors.length === 0) {
      this.errors.push('Missing or empty required field: flavors');
    }

    // At least one platform must be enabled
    const flutterEnabled = config.flutter?.enabled === true;
    const rnEnabled = config.reactNative?.enabled === true;

    if (!flutterEnabled && !rnEnabled) {
      this.errors.push('At least one platform (flutter or reactNative) must be enabled');
    }
  }

  /**
   * Validate Flutter configuration and resources
   */
  validateFlutter() {
    const fs = getFSWrapper();
    const flutter = this.configLoader.getFlutter();
    const flavors = this.configLoader.getFlavors();
    const basePath = this.configLoader.basePath;

    // Get raw baseArchPath to check if it's a git URL
    const rawBaseArchPath = flutter.baseArchPath || 'basearch_flutter';
    
    // Skip local path validation if it's a git URL (will be cloned during setup)
    if (!isGitUrl(rawBaseArchPath)) {
      // Validate base architecture folder (local path)
      const baseArchPath = this.configLoader.getFlutterBaseArchPath();
      if (!fs.exists(baseArchPath)) {
        this.errors.push(`Flutter base architecture folder not found: ${baseArchPath}`);
        return; // Can't continue validation without base arch
      }

      // Check for base_project_flutter subfolder
      const projectPath = path.join(baseArchPath, 'base_project_flutter');
      if (!fs.exists(projectPath)) {
        this.errors.push(`Flutter base project not found: ${projectPath}`);
      }
    } else {
      // For git URLs, just validate that the URL format looks correct
      // Actual cloning will happen during setup
      const logger = getLogger();
      logger.info(`Flutter base architecture will be cloned from: ${rawBaseArchPath}`);
    }

    // Validate resource folder
    const resourcePath = this.configLoader.getFlutterResourcePath();
    if (!fs.exists(resourcePath)) {
      this.errors.push(`Flutter resource folder not found: ${resourcePath}`);
      return;
    }

    // Validate features and their resources
    const features = flutter.features || {};

    // Firebase validation
    if (features.useFirebase) {
      for (const flavor of flavors) {
        // Android Firebase
        const androidFirebase = flutter.firebase?.android?.[flavor];
        if (androidFirebase) {
          const firebasePath = this.configLoader.resolvePath(androidFirebase);
          if (!fs.exists(firebasePath)) {
            this.errors.push(`Flutter Firebase file not found for ${flavor} (Android): ${firebasePath}`);
          }
        } else {
          this.errors.push(`Flutter Firebase Android path not configured for flavor: ${flavor}`);
        }

        // iOS Firebase
        const iosFirebase = flutter.firebase?.ios?.[flavor];
        if (iosFirebase) {
          const firebasePath = this.configLoader.resolvePath(iosFirebase);
          if (!fs.exists(firebasePath)) {
            this.errors.push(`Flutter Firebase file not found for ${flavor} (iOS): ${firebasePath}`);
          }
        } else {
          this.errors.push(`Flutter Firebase iOS path not configured for flavor: ${flavor}`);
        }
      }
    }

    // Env files validation
    if (features.useEnvFiles) {
      for (const flavor of flavors) {
        const envPath = flutter.env?.[flavor];
        if (envPath) {
          const fullPath = this.configLoader.resolvePath(envPath);
          if (!fs.exists(fullPath)) {
            this.errors.push(`Flutter env file not found for ${flavor}: ${fullPath}`);
          }
        } else {
          this.errors.push(`Flutter env path not configured for flavor: ${flavor}`);
        }
      }
    }

    // Icons validation
    if (features.useCustomIcons) {
      for (const flavor of flavors) {
        // Android icons
        const androidIconPath = flutter.icons?.android?.[flavor];
        if (androidIconPath) {
          const fullPath = this.configLoader.resolvePath(androidIconPath);
          if (!fs.exists(fullPath)) {
            this.errors.push(`Flutter Android icons not found for ${flavor}: ${fullPath}`);
          }
        } else {
          this.errors.push(`Flutter Android icons path not configured for flavor: ${flavor}`);
        }

        // iOS icons
        const iosIconPath = flutter.icons?.ios?.[flavor];
        if (iosIconPath) {
          const fullPath = this.configLoader.resolvePath(iosIconPath);
          if (!fs.exists(fullPath)) {
            this.errors.push(`Flutter iOS icons not found for ${flavor}: ${fullPath}`);
          }
        } else {
          this.errors.push(`Flutter iOS icons path not configured for flavor: ${flavor}`);
        }
      }
    }

    // Android config validation
    if (!flutter.android?.baseApplicationId) {
      this.errors.push('Flutter Android baseApplicationId not configured');
    }

    // iOS config validation
    if (!flutter.ios?.baseBundleId) {
      this.errors.push('Flutter iOS baseBundleId not configured');
    }
  }

  /**
   * Validate React Native configuration and resources
   */
  validateReactNative() {
    const fs = getFSWrapper();
    const rn = this.configLoader.getReactNative();
    const flavors = this.configLoader.getFlavors();

    // Get raw baseArchPath to check if it's a git URL
    const rawBaseArchPath = rn.baseArchPath || 'basearch_rn';
    
    // Skip local path validation if it's a git URL (will be cloned during setup)
    if (!isGitUrl(rawBaseArchPath)) {
      // Validate base architecture folder (local path)
      const baseArchPath = this.configLoader.getReactNativeBaseArchPath();
      if (!fs.exists(baseArchPath)) {
        this.errors.push(`React Native base architecture folder not found: ${baseArchPath}`);
        return;
      }
    } else {
      // For git URLs, just validate that the URL format looks correct
      // Actual cloning will happen during setup
      const logger = getLogger();
      logger.info(`React Native base architecture will be cloned from: ${rawBaseArchPath}`);
    }

    // Validate resource folder
    const resourcePath = this.configLoader.getReactNativeResourcePath();
    if (!fs.exists(resourcePath)) {
      this.errors.push(`React Native resource folder not found: ${resourcePath}`);
      return;
    }

    // Validate features and their resources
    const features = rn.features || {};

    // Firebase validation
    if (features.useFirebase) {
      for (const flavor of flavors) {
        // Android Firebase
        const androidFirebase = rn.firebase?.android?.[flavor];
        if (androidFirebase) {
          const firebasePath = this.configLoader.resolvePath(androidFirebase);
          if (!fs.exists(firebasePath)) {
            this.errors.push(`React Native Firebase file not found for ${flavor} (Android): ${firebasePath}`);
          }
        } else {
          this.errors.push(`React Native Firebase Android path not configured for flavor: ${flavor}`);
        }

        // iOS Firebase
        const iosFirebase = rn.firebase?.ios?.[flavor];
        if (iosFirebase) {
          const firebasePath = this.configLoader.resolvePath(iosFirebase);
          if (!fs.exists(firebasePath)) {
            this.errors.push(`React Native Firebase file not found for ${flavor} (iOS): ${firebasePath}`);
          }
        } else {
          this.errors.push(`React Native Firebase iOS path not configured for flavor: ${flavor}`);
        }
      }
    }

    // Env files validation
    if (features.useEnvFiles) {
      for (const flavor of flavors) {
        const envPath = rn.env?.[flavor];
        if (envPath) {
          const fullPath = this.configLoader.resolvePath(envPath);
          if (!fs.exists(fullPath)) {
            this.errors.push(`React Native env file not found for ${flavor}: ${fullPath}`);
          }
        } else {
          this.errors.push(`React Native env path not configured for flavor: ${flavor}`);
        }
      }
    }

    // Icons validation
    if (features.useCustomIcons) {
      for (const flavor of flavors) {
        // Android icons
        const androidIconPath = rn.icons?.android?.[flavor];
        if (androidIconPath) {
          const fullPath = this.configLoader.resolvePath(androidIconPath);
          if (!fs.exists(fullPath)) {
            this.errors.push(`React Native Android icons not found for ${flavor}: ${fullPath}`);
          }
        } else {
          this.errors.push(`React Native Android icons path not configured for flavor: ${flavor}`);
        }

        // iOS icons
        const iosIconPath = rn.icons?.ios?.[flavor];
        if (iosIconPath) {
          const fullPath = this.configLoader.resolvePath(iosIconPath);
          if (!fs.exists(fullPath)) {
            this.errors.push(`React Native iOS icons not found for ${flavor}: ${fullPath}`);
          }
        } else {
          this.errors.push(`React Native iOS icons path not configured for flavor: ${flavor}`);
        }
      }
    }

    // Android config validation
    if (!rn.android?.baseApplicationId) {
      this.errors.push('React Native Android baseApplicationId not configured');
    }

    // iOS config validation
    if (!rn.ios?.baseBundleId) {
      this.errors.push('React Native iOS baseBundleId not configured');
    }
  }

  /**
   * Validate output directory state
   */
  validateOutputDirectory() {
    const fs = getFSWrapper();
    const meta = this.configLoader.getMeta();
    const basePath = this.configLoader.basePath;
    const outputDir = path.join(basePath, meta.outputDirectory);

    if (fs.exists(outputDir)) {
      if (!meta.overwriteIfExists) {
        this.errors.push(`Output directory already exists and overwriteIfExists is false: ${outputDir}`);
        return false;
      }
    }

    return true;
  }

  /**
   * Get validation errors
   */
  getErrors() {
    return [...this.errors];
  }

  /**
   * Get validation warnings
   */
  getWarnings() {
    return [...this.warnings];
  }
}

module.exports = { Validator };
