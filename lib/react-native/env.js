/**
 * React Native environment file setup
 * Handles copying .env files per flavor
 */

const path = require('path');
const { getFSWrapper } = require('../core/fs-wrapper');
const { getLogger } = require('../core/logger');

/**
 * Copy environment files for all flavors
 */
function copyEnvFiles(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const rn = configLoader.getReactNative();
  if (!rn.features?.useEnvFiles) {
    logger.info('Env files disabled, skipping');
    return;
  }

  logger.subsection('Copying React Native Environment Files');

  const flavors = configLoader.getFlavors();

  for (const flavor of flavors) {
    const envSrc = rn.env?.[flavor];
    if (envSrc) {
      const srcPath = configLoader.resolvePath(envSrc);
      const destPath = path.join(outputDir, `.env.${flavor}`);

      if (fs.exists(srcPath)) {
        fs.copyFile(srcPath, destPath);
        logger.info(`Copied .env.${flavor}`);
      } else {
        logger.warn(`Env file not found for ${flavor}: ${srcPath}`);
      }
    }
  }

  // Create default .env file (copy from first flavor or dev)
  const defaultFlavor = flavors.includes('dev') ? 'dev' : flavors[0];
  const defaultEnvSrc = rn.env?.[defaultFlavor];
  if (defaultEnvSrc) {
    const srcPath = configLoader.resolvePath(defaultEnvSrc);
    const destPath = path.join(outputDir, '.env');

    if (fs.exists(srcPath)) {
      fs.copyFile(srcPath, destPath);
      logger.info(`Created default .env from ${defaultFlavor}`);
    }
  }

  // Also create flavor-mapped env files for react-native-config
  // (development, stage, production)
  const flavorMapping = {
    'dev': 'development',
    'stage': 'stage',
    'prod': 'production'
  };

  for (const flavor of flavors) {
    const mappedName = flavorMapping[flavor] || flavor;
    const envSrc = rn.env?.[flavor];

    if (envSrc && mappedName !== flavor) {
      const srcPath = configLoader.resolvePath(envSrc);
      const destPath = path.join(outputDir, `.env.${mappedName}`);

      if (fs.exists(srcPath)) {
        fs.copyFile(srcPath, destPath);
        logger.info(`Copied .env.${mappedName} (mapped from ${flavor})`);
      }
    }
  }

  logger.success('Environment files copied');
}

/**
 * Update babel.config.js for react-native-dotenv if needed
 */
function updateBabelConfig(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const rn = configLoader.getReactNative();
  if (!rn.features?.useEnvFiles) {
    return;
  }

  logger.subsection('Checking Babel Configuration');

  const babelConfigPath = path.join(outputDir, 'babel.config.js');

  if (!fs.exists(babelConfigPath)) {
    logger.info('babel.config.js not found, skipping');
    return;
  }

  const content = fs.readFile(babelConfigPath);

  // Check if react-native-dotenv is already configured
  if (content.includes('react-native-dotenv') || content.includes('module:react-native-dotenv')) {
    logger.info('react-native-dotenv already configured');
    return;
  }

  logger.info('Babel config does not include react-native-dotenv - manual configuration may be needed');
}

module.exports = {
  copyEnvFiles,
  updateBabelConfig
};
