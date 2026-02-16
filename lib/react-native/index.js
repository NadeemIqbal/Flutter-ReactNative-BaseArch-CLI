/**
 * React Native setup orchestrator
 * Coordinates all React Native setup operations
 */

const { getLogger } = require('../core/logger');
const project = require('./project');
const android = require('./android');
const ios = require('./ios');
const env = require('./env');

/**
 * Run complete React Native setup
 */
async function setup(configLoader) {
  const logger = getLogger();

  logger.section('React Native Setup');

  const rn = configLoader.getReactNative();
  if (!rn.enabled) {
    logger.info('React Native is disabled, skipping');
    return null;
  }

  try {
    // 1. Clone base architecture
    const outputDir = project.cloneBaseArchitecture(configLoader);

    // 2. Update project files
    const appName = project.updateAppJson(configLoader, outputDir);
    project.updatePackageJson(configLoader, outputDir, appName);
    project.updateIndexJs(configLoader, outputDir, appName);
    project.updateAppTsx(configLoader, outputDir, appName);

    // 3. Configure Android
    logger.section('React Native Android Configuration');
    android.configureGradle(configLoader, outputDir);
    android.updateRootGradle(configLoader, outputDir);
    android.refactorPackagePaths(configLoader, outputDir, appName);
    android.updateAndroidManifests(configLoader, outputDir);
    android.updateFlavorStrings(configLoader, outputDir);
    android.copyFirebaseFiles(configLoader, outputDir);
    android.copyLauncherIcons(configLoader, outputDir);

    if (rn.signing?.android) {
      android.configureSigningConfigs(configLoader, outputDir);
    }

    // 4. Configure iOS
    logger.section('React Native iOS Configuration');
    ios.configureXcodeProject(configLoader, outputDir, appName);
    ios.updatePodfile(configLoader, outputDir);
    ios.updateInfoPlists(configLoader, outputDir, appName);
    ios.renameProject(configLoader, outputDir, appName);
    ios.copyFirebaseFiles(configLoader, outputDir);
    ios.copyAppIcons(configLoader, outputDir);

    // 5. Copy environment files
    env.copyEnvFiles(configLoader, outputDir);
    env.updateBabelConfig(configLoader, outputDir);

    logger.section('React Native Setup Complete');
    logger.success(`React Native project created at: ${outputDir}`);

    return outputDir;
  } catch (error) {
    logger.error(`React Native setup failed: ${error.message}`);
    throw error;
  }
}

module.exports = {
  setup,
  project,
  android,
  ios,
  env
};
