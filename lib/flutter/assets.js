/**
 * Flutter assets setup
 * Handles copying configured assets to the project
 */

const path = require('path');
const { getFSWrapper } = require('../core/fs-wrapper');
const { getLogger } = require('../core/logger');

/**
 * Copy all configured assets
 */
function copyAssets(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const flutter = configLoader.getFlutter();
  const assetsCopy = flutter.assets?.copy;

  if (!assetsCopy || assetsCopy.length === 0) {
    logger.info('No assets configured for copying');
    return;
  }

  logger.subsection('Copying Flutter Assets');

  for (const asset of assetsCopy) {
    const srcPath = configLoader.resolvePath(asset.from);
    const destPath = path.join(outputDir, asset.to);

    if (fs.exists(srcPath)) {
      if (fs.isDirectory(srcPath)) {
        fs.copyDir(srcPath, destPath);
      } else {
        fs.copyFile(srcPath, destPath);
      }
      logger.info(`Copied: ${asset.from} -> ${asset.to}`);
    } else {
      logger.warn(`Asset source not found: ${srcPath}`);
    }
  }

  logger.success('Assets copied');
}

module.exports = {
  copyAssets
};
