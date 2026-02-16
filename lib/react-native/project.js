/**
 * React Native project setup
 * Handles cloning base architecture and updating project files
 */

const path = require('path');
const { getFSWrapper } = require('../core/fs-wrapper');
const { getLogger } = require('../core/logger');

/**
 * Clone React Native base architecture to output directory
 */
function cloneBaseArchitecture(configLoader) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Cloning React Native Base Architecture');

  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const outputDir = configLoader.getReactNativeOutputDir();

  // Check if output exists
  const meta = configLoader.getMeta();
  if (fs.exists(outputDir)) {
    if (meta.overwriteIfExists) {
      logger.info(`Removing existing output directory: ${outputDir}`);
      fs.delete(outputDir);
    } else {
      throw new Error(`Output directory already exists: ${outputDir}`);
    }
  }

  // Copy base project
  fs.copyDir(baseArchPath, outputDir, {
    exclude: ['.git', 'node_modules', '.gradle', 'build', 'Pods', '.idea', '*.lock']
  });

  logger.success('Base architecture cloned');
  return outputDir;
}

/**
 * Update app.json with project configuration
 */
function updateAppJson(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating app.json');

  const meta = configLoader.getMeta();
  const common = configLoader.getCommon();
  const appJsonPath = path.join(outputDir, 'app.json');

  // Convert project name to valid app name (PascalCase)
  const appName = meta.projectName
    .split(/[^a-zA-Z0-9]/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');

  const displayName = common.appDisplayName?.prod || common.appDisplayName?.dev || meta.projectName;

  const appJson = {
    name: appName,
    displayName: displayName
  };

  fs.writeJson(appJsonPath, appJson);
  logger.success(`Updated app.json with name: ${appName}`);

  return appName;
}

/**
 * Update package.json with project configuration
 */
function updatePackageJson(configLoader, outputDir, appName) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating package.json');

  const meta = configLoader.getMeta();
  const rn = configLoader.getReactNative();
  const packageJsonPath = path.join(outputDir, 'package.json');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'package.json');
  const packageJson = fs.readJson(sourcePath);

  // Update name
  packageJson.name = appName;

  // Update scripts with new app IDs
  const baseAppId = rn.android?.baseApplicationId || 'com.example.app';
  const flavors = configLoader.getFlavors();

  // Generate flavor-specific scripts
  const newScripts = { ...packageJson.scripts };

  for (const flavor of flavors) {
    const suffix = rn.android?.flavorSuffix?.[flavor] || '';
    const appId = baseAppId + suffix;
    
    // Map flavor names to gradle flavor names
    const gradleFlavor = mapFlavorToGradle(flavor);

    newScripts[`android:${flavor}`] = `react-native run-android --mode=${gradleFlavor}debug --appId=${appId}`;
    newScripts[`android:${flavor}-release`] = `react-native run-android --mode=${gradleFlavor}release --appId=${appId}`;
  }

  packageJson.scripts = newScripts;

  fs.writeJson(packageJsonPath, packageJson);
  logger.success('Updated package.json');
}

/**
 * Map flavor name to Gradle flavor name
 */
function mapFlavorToGradle(flavor) {
  const mapping = {
    'dev': 'development',
    'stage': 'stage',
    'prod': 'production'
  };
  return mapping[flavor] || flavor;
}

/**
 * Update index.js with correct app name
 */
function updateIndexJs(configLoader, outputDir, appName) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating index.js');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'index.js');
  const indexPath = path.join(outputDir, 'index.js');

  if (fs.exists(sourcePath)) {
    let content = fs.readFile(sourcePath);
    content = content.replace(
      /AppRegistry\.registerComponent\(['"]([^'"]+)['"]/,
      `AppRegistry.registerComponent('${appName}'`
    );
    fs.writeFile(indexPath, content);
    logger.success('Updated index.js');
  }
}

/**
 * Update App.tsx if needed
 */
function updateAppTsx(configLoader, outputDir, appName) {
  const fs = getFSWrapper();
  const logger = getLogger();

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'App.tsx');
  const appTsxPath = path.join(outputDir, 'App.tsx');

  if (fs.exists(sourcePath)) {
    // Update any hardcoded app names
    let content = fs.readFile(sourcePath);
    
    // Replace old app name references
    content = content.replace(/ReactNativeBoilerPlate/g, appName);
    
    fs.writeFile(appTsxPath, content);
    logger.info('Updated App.tsx');
  }
}

module.exports = {
  cloneBaseArchitecture,
  updateAppJson,
  updatePackageJson,
  updateIndexJs,
  updateAppTsx,
  mapFlavorToGradle
};
