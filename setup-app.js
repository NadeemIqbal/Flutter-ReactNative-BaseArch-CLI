#!/usr/bin/env node

/**
 * setup-app.js
 * 
 * A Node.js CLI tool that generates fully working Flutter and React Native apps
 * using a resource-driven approach.
 * 
 * Features:
 * - Deterministic and idempotent
 * - CI safe
 * - Supports dry-run mode
 * - Configuration driven via config.json
 * 
 * Usage:
 *   node setup-app.js [options]
 * 
 * Options:
 *   --dry-run     Preview changes without modifying filesystem
 *   --config      Path to config file (default: config.json)
 *   --help        Show help
 */

const path = require('path');
const { ConfigLoader } = require('./lib/core/config-loader');
const { Validator } = require('./lib/core/validator');
const { getLogger } = require('./lib/core/logger');
const { getFSWrapper } = require('./lib/core/fs-wrapper');
const { cleanupClone } = require('./lib/core/git-clone');
const flutter = require('./lib/flutter');
const reactNative = require('./lib/react-native');

/**
 * Parse command line arguments
 */
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    dryRun: false,
    configPath: 'config.json',
    help: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case '--dry-run':
      case '-d':
        options.dryRun = true;
        break;

      case '--config':
      case '-c':
        if (args[i + 1]) {
          options.configPath = args[++i];
        }
        break;

      case '--help':
      case '-h':
        options.help = true;
        break;

      default:
        if (arg.startsWith('-')) {
          console.error(`Unknown option: ${arg}`);
          process.exit(1);
        }
    }
  }

  return options;
}

/**
 * Show help message
 */
function showHelp() {
  console.log(`
setup-app.js - Generate Flutter and React Native apps from base architectures

USAGE:
  node setup-app.js [options]

OPTIONS:
  --dry-run, -d     Preview changes without modifying filesystem
  --config, -c      Path to config file (default: config.json)
  --help, -h        Show this help message

DESCRIPTION:
  This tool reads configuration from config.json and generates fully
  configured Flutter and/or React Native applications based on the
  specified base architectures and resources.

  The tool supports:
  - Multiple flavors (dev, stage, prod)
  - Firebase configuration per flavor
  - Custom app icons per flavor
  - Environment files per flavor
  - Android and iOS signing configurations
  - Cloning base architectures from Bitbucket/Git repositories at runtime
    Cloned directories are automatically cleaned up after setup completes.
  - Support for private repositories:
    * Simple: Embed credentials in URL: https://username:token@bitbucket.org/user/repo.git
      Then specify branch: baseArchBranch: "main"
    * SSH: Use git@bitbucket.org:user/repo.git (requires SSH keys)
    * Alternative: Use baseArchUsername/baseArchPassword fields or environment variables

EXAMPLES:
  # Run with default config
  node setup-app.js

  # Preview changes without making them
  node setup-app.js --dry-run

  # Use custom config file
  node setup-app.js --config my-config.json

  # Combine options
  node setup-app.js --dry-run --config production.json
`);
}

/**
 * Main entry point
 */
async function main() {
  const startTime = Date.now();

  // Parse CLI arguments
  const options = parseArgs();

  if (options.help) {
    showHelp();
    process.exit(0);
  }

  // Resolve config path
  const configPath = path.resolve(process.cwd(), options.configPath);

  // Initialize logger (will be updated with dry-run status after config load)
  let logger = getLogger(false);
  let configLoader = null;

  try {
    logger.section('Setup App CLI');
    logger.info(`Config file: ${configPath}`);

    // Load configuration
    configLoader = new ConfigLoader(configPath);
    const config = configLoader.load();

    // Determine dry-run mode (CLI flag overrides config)
    const dryRun = options.dryRun || config.meta?.dryRun === true;

    // Update logger and fs wrapper with dry-run status
    logger = getLogger(dryRun);
    const fsWrapper = getFSWrapper(dryRun);

    // Set dry-run mode on config loader (for git cloning)
    configLoader.setDryRun(dryRun);

    if (dryRun) {
      logger.section('DRY RUN MODE');
      logger.info('No files will be created or modified');
    }

    // Log configuration summary
    logger.subsection('Configuration Summary');
    logger.info(`Project name: ${config.meta.projectName}`);
    logger.info(`Output directory: ${config.meta.outputDirectory}`);
    logger.info(`Flavors: ${config.flavors.join(', ')}`);
    logger.info(`Flutter enabled: ${config.flutter?.enabled || false}`);
    logger.info(`React Native enabled: ${config.reactNative?.enabled || false}`);
    logger.info(`Overwrite if exists: ${config.meta.overwriteIfExists || false}`);

    // Validate configuration
    const validator = new Validator(configLoader);
    validator.validate();

    // Check output directory
    if (!validator.validateOutputDirectory()) {
      throw new Error('Output directory validation failed');
    }

    // Track results
    const results = {
      flutter: null,
      reactNative: null
    };

    // Setup Flutter if enabled
    if (configLoader.isFlutterEnabled()) {
      results.flutter = await flutter.setup(configLoader);
    }

    // Setup React Native if enabled
    if (configLoader.isReactNativeEnabled()) {
      results.reactNative = await reactNative.setup(configLoader);
    }

    // Final summary
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    const stats = fsWrapper.getStats();

    logger.section('Setup Complete');
    logger.summary(stats);
    logger.info(`Duration: ${duration}s`);

    if (results.flutter) {
      logger.success(`Flutter app: ${results.flutter}`);
    }

    if (results.reactNative) {
      logger.success(`React Native app: ${results.reactNative}`);
    }

    // Cleanup cloned directories
    const clonedDirs = configLoader.getClonedDirectories();
    if (clonedDirs.length > 0) {
      logger.subsection('Cleaning Up Cloned Directories');
      for (const cloneInfo of clonedDirs) {
        cleanupClone(cloneInfo.path, dryRun);
      }
    }

    if (dryRun) {
      logger.info('');
      logger.info('This was a dry run. Run without --dry-run to apply changes.');
    } else {
      logger.info('');
      logger.info('Next steps:');
      if (results.flutter) {
        logger.info('  Flutter:');
        logger.info(`    cd ${results.flutter}`);
        logger.info('    flutter pub get');
        logger.info('    flutter run --flavor dev -t lib/main_dev.dart');
      }
      if (results.reactNative) {
        logger.info('  React Native:');
        logger.info(`    cd ${results.reactNative}`);
        logger.info('    npm install');
        logger.info('    npx react-native run-android --mode=developmentdebug');
      }
    }

    process.exit(0);
  } catch (error) {
    logger.error(`Setup failed: ${error.message}`);

    // Cleanup cloned directories even on error
    if (configLoader) {
      try {
        const clonedDirs = configLoader.getClonedDirectories();
        if (clonedDirs.length > 0) {
          logger.info('Cleaning up cloned directories after error...');
          const dryRun = options.dryRun || false;
          for (const cloneInfo of clonedDirs) {
            cleanupClone(cloneInfo.path, dryRun);
          }
        }
      } catch (cleanupError) {
        logger.warn(`Failed to cleanup after error: ${cleanupError.message}`);
      }
    }

    if (process.env.DEBUG) {
      console.error(error.stack);
    }

    process.exit(1);
  }
}

// Run main function
main().catch(error => {
  console.error('Unexpected error:', error);
  process.exit(1);
});
