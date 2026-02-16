/**
 * Flutter environment file setup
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

  const flutter = configLoader.getFlutter();
  if (!flutter.features?.useEnvFiles) {
    logger.info('Env files disabled, skipping');
    return;
  }

  logger.subsection('Copying Flutter Environment Files');

  const flavors = configLoader.getFlavors();

  for (const flavor of flavors) {
    const envSrc = flutter.env?.[flavor];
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

  // Create default .env file (copy from first flavor or prod)
  const defaultFlavor = flavors.includes('prod') ? 'prod' : flavors[0];
  const defaultEnvSrc = flutter.env?.[defaultFlavor];
  if (defaultEnvSrc) {
    const srcPath = configLoader.resolvePath(defaultEnvSrc);
    const destPath = path.join(outputDir, '.env');

    if (fs.exists(srcPath)) {
      fs.copyFile(srcPath, destPath);
      logger.info(`Created default .env from ${defaultFlavor}`);
    }
  }

  logger.success('Environment files copied');
}

/**
 * Update pubspec.yaml to include all env files as assets
 */
function updatePubspecAssets(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const flutter = configLoader.getFlutter();
  if (!flutter.features?.useEnvFiles) {
    return;
  }

  logger.subsection('Updating pubspec.yaml Assets');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getFlutterBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'base_project_flutter', 'pubspec.yaml');
  const pubspecPath = path.join(outputDir, 'pubspec.yaml');
  let content = fs.readFile(sourcePath);

  const flavors = configLoader.getFlavors();

  // Build the assets list for env files
  const envAssets = flavors.map(f => `    - .env.${f}`).join('\n');

  // Check if assets section exists and update it
  if (content.includes('assets:')) {
    // Find the assets section and add env files
    const assetsMatch = content.match(/(\s+assets:\s*\n)([\s\S]*?)(\n\s+#|\n\s+fonts:|\n\w|\n$)/);
    if (assetsMatch) {
      const existingAssets = assetsMatch[2];
      
      // Check if .env files are already listed
      if (!existingAssets.includes('.env.dev') && !existingAssets.includes('.env.stage')) {
        const updatedAssets = existingAssets.trimEnd() + '\n' + envAssets + '\n';
        content = content.replace(assetsMatch[2], updatedAssets);
      }
    }
  }

  fs.writeFile(pubspecPath, content);
  logger.success('pubspec.yaml assets updated');
}

module.exports = {
  copyEnvFiles,
  updatePubspecAssets
};
