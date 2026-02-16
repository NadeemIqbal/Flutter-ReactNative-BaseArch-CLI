/**
 * Flutter setup orchestrator
 * Coordinates all Flutter setup operations
 */

const { getLogger } = require('../core/logger');
const project = require('./project');
const android = require('./android');
const ios = require('./ios');
const env = require('./env');
const assets = require('./assets');

/**
 * Run complete Flutter setup
 */
async function setup(configLoader) {
  const logger = getLogger();

  logger.section('Flutter Setup');

  const flutter = configLoader.getFlutter();
  if (!flutter.enabled) {
    logger.info('Flutter is disabled, skipping');
    return null;
  }

  try {
    // 1. Clone base architecture
    const outputDir = project.cloneBaseArchitecture(configLoader);

    // 2. Update project files
    project.updatePubspec(configLoader, outputDir);
    project.updateMainDart(configLoader, outputDir);

    // 3. Create flavor entry points
    if (flutter.features?.useFlavors !== false) {
      project.createFlavorEntryPoints(configLoader, outputDir);
    }

    // 4. Configure Android
    logger.section('Flutter Android Configuration');
    android.configureGradle(configLoader, outputDir);
    android.createFlavorSourceSets(configLoader, outputDir);
    android.updateAndroidManifest(configLoader, outputDir);
    android.copyFirebaseFiles(configLoader, outputDir);
    android.copyLauncherIcons(configLoader, outputDir);
    
    if (flutter.signing?.android) {
      android.configureSigningConfigs(configLoader, outputDir);
    }

    // 5. Configure iOS
    logger.section('Flutter iOS Configuration');
    ios.configureXcodeProject(configLoader, outputDir);
    ios.createXcodeSchemes(configLoader, outputDir);
    ios.createFlavorConfigs(configLoader, outputDir);
    ios.updateInfoPlist(configLoader, outputDir);
    ios.copyFirebaseFiles(configLoader, outputDir);
    ios.copyAppIcons(configLoader, outputDir);

    // 6. Copy environment files
    env.copyEnvFiles(configLoader, outputDir);
    env.updatePubspecAssets(configLoader, outputDir);

    // 7. Copy assets
    assets.copyAssets(configLoader, outputDir);

    logger.section('Flutter Setup Complete');
    logger.success(`Flutter project created at: ${outputDir}`);

    return outputDir;
  } catch (error) {
    logger.error(`Flutter setup failed: ${error.message}`);
    throw error;
  }
}

module.exports = {
  setup,
  project,
  android,
  ios,
  env,
  assets
};
