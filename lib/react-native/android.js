/**
 * React Native Android setup
 * Handles Gradle configuration, package refactoring, Firebase, and icons
 */

const path = require('path');
const { getFSWrapper } = require('../core/fs-wrapper');
const { getLogger } = require('../core/logger');
const { mapFlavorToGradle } = require('./project');

/**
 * Configure Android build.gradle with flavors
 */
function configureGradle(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Configuring Android Gradle');

  const rn = configLoader.getReactNative();
  const flavors = configLoader.getFlavors();
  const common = configLoader.getCommon();
  const android = rn.android || {};

  const gradlePath = path.join(outputDir, 'android', 'app', 'build.gradle');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'android', 'app', 'build.gradle');
  let content = fs.readFile(sourcePath);

  // Update namespace
  const baseAppId = android.baseApplicationId || 'com.example.app';
  content = content.replace(
    /namespace\s+"[^"]+"/,
    `namespace "${baseAppId}"`
  );

  // Update product flavors
  const flavorConfig = generateFlavorConfig(configLoader, flavors);

  // Replace existing productFlavors block
  const flavorRegex = /productFlavors\s*\{[\s\S]*?\n\s{4}\}/;
  if (flavorRegex.test(content)) {
    content = content.replace(flavorRegex, flavorConfig);
  }

  // Update defaultConfig applicationId
  content = content.replace(
    /applicationId\s+"[^"]+"/,
    `applicationId "${baseAppId}"`
  );

  // Update envConfigFiles mapping
  const envConfigFiles = generateEnvConfigFiles(flavors);
  const envConfigRegex = /project\.ext\.envConfigFiles\s*=\s*\[[\s\S]*?\]/;
  if (envConfigRegex.test(content)) {
    content = content.replace(envConfigRegex, envConfigFiles);
  }

  fs.writeFile(gradlePath, content);
  logger.success('Gradle configuration updated');
}

/**
 * Generate Gradle flavor configuration
 */
function generateFlavorConfig(configLoader, flavors) {
  const rn = configLoader.getReactNative();
  const android = rn.android || {};
  const common = configLoader.getCommon();
  const baseAppId = android.baseApplicationId || 'com.example.app';

  let config = `productFlavors {`;

  for (const flavor of flavors) {
    const gradleFlavor = mapFlavorToGradle(flavor);
    const suffix = android.flavorSuffix?.[flavor] || '';
    const appId = baseAppId + suffix;
    const appName = common.appDisplayName?.[flavor] || 'App';

    config += `
        ${gradleFlavor} {
            minSdkVersion rootProject.ext.minSdkVersion
            applicationId "${appId}"
            targetSdkVersion rootProject.ext.targetSdkVersion
            resValue "string", "build_config_package", "${baseAppId}"
        }`;
  }

  config += `
    }`;

  return config;
}

/**
 * Generate envConfigFiles mapping
 */
function generateEnvConfigFiles(flavors) {
  let config = `project.ext.envConfigFiles = [`;

  for (const flavor of flavors) {
    const gradleFlavor = mapFlavorToGradle(flavor);
    const envFile = `.env.${flavor}`;

    config += `
   ${gradleFlavor}debug: "${envFile}",
   ${gradleFlavor}release: "${envFile}",`;
  }

  config += `
]`;

  return config;
}

/**
 * Update root build.gradle with SDK versions
 */
function updateRootGradle(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating Root build.gradle');

  const rn = configLoader.getReactNative();
  const android = rn.android || {};
  const rootGradlePath = path.join(outputDir, 'android', 'build.gradle');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'android', 'build.gradle');

  if (!fs.exists(sourcePath)) {
    logger.warn('Root build.gradle not found');
    return;
  }

  let content = fs.readFile(sourcePath);

  // Update SDK versions if specified
  if (android.minSdk) {
    content = content.replace(
      /minSdkVersion\s*=\s*\d+/,
      `minSdkVersion = ${android.minSdk}`
    );
  }

  if (android.targetSdk) {
    content = content.replace(
      /targetSdkVersion\s*=\s*\d+/,
      `targetSdkVersion = ${android.targetSdk}`
    );
  }

  if (android.compileSdk) {
    content = content.replace(
      /compileSdkVersion\s*=\s*\d+/,
      `compileSdkVersion = ${android.compileSdk}`
    );
  }

  fs.writeFile(rootGradlePath, content);
  logger.success('Root build.gradle updated');
}

/**
 * Refactor package paths (rename com.reactnativeboilerplate to new package)
 */
function refactorPackagePaths(configLoader, outputDir, appName) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Refactoring Android Package Paths');

  const rn = configLoader.getReactNative();
  const baseAppId = rn.android?.baseApplicationId || 'com.example.app';
  const oldPackage = 'com.reactnativeboilerplate';
  const newPackage = baseAppId;

  // Convert package to path
  const oldPackagePath = oldPackage.replace(/\./g, path.sep);
  const newPackagePath = newPackage.replace(/\./g, path.sep);

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourceJavaDir = path.join(baseArchPath, 'android', 'app', 'src', 'main', 'java');
  const sourceDir = path.join(sourceJavaDir, oldPackagePath);

  const javaDir = path.join(outputDir, 'android', 'app', 'src', 'main', 'java');
  const newDir = path.join(javaDir, newPackagePath);

  // Create new directory structure
  fs.mkdir(newDir);

  // Copy and update Kotlin files
  const kotlinFiles = ['MainActivity.kt', 'MainApplication.kt'];

  for (const file of kotlinFiles) {
    const sourceFilePath = path.join(sourceDir, file);
    const newFilePath = path.join(newDir, file);

    if (fs.exists(sourceFilePath)) {
      let content = fs.readFile(sourceFilePath);

      // Update package declaration
      content = content.replace(
        new RegExp(`package\\s+${oldPackage.replace(/\./g, '\\.')}`),
        `package ${newPackage}`
      );

      // Update component name reference
      content = content.replace(
        /getMainComponentName\(\):\s*String\s*=\s*"[^"]+"/,
        `getMainComponentName(): String = "${appName}"`
      );

      fs.writeFile(newFilePath, content);
      logger.info(`Refactored ${file}`);
    }
  }

  // Remove old package directory if different from new (only in non-dry-run mode)
  if (oldPackage !== newPackage && !fs.dryRun) {
    const oldDirToDelete = path.join(javaDir, 'com', 'reactnativeboilerplate');
    if (fs.exists(oldDirToDelete)) {
      fs.delete(oldDirToDelete);
      logger.info('Removed old package directory');
    }
  }

  logger.success('Package paths refactored');
}

/**
 * Update Android manifests
 */
function updateAndroidManifests(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating Android Manifests');

  const rn = configLoader.getReactNative();
  const baseAppId = rn.android?.baseApplicationId || 'com.example.app';
  const oldPackage = 'com.reactnativeboilerplate';

  // Read from source base architecture
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourceSrcDir = path.join(baseArchPath, 'android', 'app', 'src');
  const destSrcDir = path.join(outputDir, 'android', 'app', 'src');

  // Update main manifest
  const sourceMainManifest = path.join(sourceSrcDir, 'main', 'AndroidManifest.xml');
  const destMainManifest = path.join(destSrcDir, 'main', 'AndroidManifest.xml');
  if (fs.exists(sourceMainManifest)) {
    let content = fs.readFile(sourceMainManifest);
    content = content.split(oldPackage).join(baseAppId);
    fs.writeFile(destMainManifest, content);
    logger.info('Updated main AndroidManifest.xml');
  }

  // Update debug manifest
  const sourceDebugManifest = path.join(sourceSrcDir, 'debug', 'AndroidManifest.xml');
  const destDebugManifest = path.join(destSrcDir, 'debug', 'AndroidManifest.xml');
  if (fs.exists(sourceDebugManifest)) {
    let content = fs.readFile(sourceDebugManifest);
    content = content.split(oldPackage).join(baseAppId);
    fs.writeFile(destDebugManifest, content);
    logger.info('Updated debug AndroidManifest.xml');
  }

  logger.success('Android manifests updated');
}

/**
 * Copy Firebase configuration files per flavor
 */
function copyFirebaseFiles(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const rn = configLoader.getReactNative();
  if (!rn.features?.useFirebase) {
    logger.info('Firebase disabled, skipping Firebase file copy');
    return;
  }

  logger.subsection('Copying Android Firebase Files');

  const flavors = configLoader.getFlavors();
  const srcDir = path.join(outputDir, 'android', 'app', 'src');

  for (const flavor of flavors) {
    const gradleFlavor = mapFlavorToGradle(flavor);
    const firebaseSrc = rn.firebase?.android?.[flavor];

    if (firebaseSrc) {
      const srcPath = configLoader.resolvePath(firebaseSrc);
      const destPath = path.join(srcDir, gradleFlavor, 'google-services.json');

      // Ensure flavor directory exists
      fs.mkdir(path.join(srcDir, gradleFlavor));

      if (fs.exists(srcPath)) {
        fs.copyFile(srcPath, destPath);
        logger.info(`Copied Firebase config for ${flavor} (${gradleFlavor})`);
      } else {
        logger.warn(`Firebase config not found for ${flavor}: ${srcPath}`);
      }
    }
  }

  logger.success('Firebase files copied');
}

/**
 * Copy launcher icons per flavor
 */
function copyLauncherIcons(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const rn = configLoader.getReactNative();
  if (!rn.features?.useCustomIcons) {
    logger.info('Custom icons disabled, skipping icon copy');
    return;
  }

  logger.subsection('Copying Android Launcher Icons');

  const flavors = configLoader.getFlavors();
  const srcDir = path.join(outputDir, 'android', 'app', 'src');

  const mipmapDirs = [
    'mipmap-mdpi',
    'mipmap-hdpi',
    'mipmap-xhdpi',
    'mipmap-xxhdpi',
    'mipmap-xxxhdpi',
    'mipmap-anydpi-v26'
  ];

  for (const flavor of flavors) {
    const gradleFlavor = mapFlavorToGradle(flavor);
    const iconSrcBase = rn.icons?.android?.[flavor];

    if (!iconSrcBase) continue;

    const iconSrcPath = configLoader.resolvePath(iconSrcBase);
    const flavorResDir = path.join(srcDir, gradleFlavor, 'res');

    // Ensure res directory exists
    fs.mkdir(flavorResDir);

    for (const mipmapDir of mipmapDirs) {
      const srcMipmapDir = path.join(iconSrcPath, mipmapDir);
      const destMipmapDir = path.join(flavorResDir, mipmapDir);

      if (fs.exists(srcMipmapDir)) {
        fs.copyDir(srcMipmapDir, destMipmapDir);
        logger.info(`Copied ${mipmapDir} icons for ${flavor}`);
      }
    }
  }

  logger.success('Launcher icons copied');
}

/**
 * Update flavor strings.xml files
 */
function updateFlavorStrings(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating Flavor Strings');

  const flavors = configLoader.getFlavors();
  const common = configLoader.getCommon();
  const srcDir = path.join(outputDir, 'android', 'app', 'src');

  for (const flavor of flavors) {
    const gradleFlavor = mapFlavorToGradle(flavor);
    const appName = common.appDisplayName?.[flavor] || 'App';

    const valuesDir = path.join(srcDir, gradleFlavor, 'res', 'values');
    fs.mkdir(valuesDir);

    const stringsContent = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${appName}</string>
</resources>`;

    fs.writeFile(path.join(valuesDir, 'strings.xml'), stringsContent);
    logger.info(`Updated strings.xml for ${flavor}`);
  }

  logger.success('Flavor strings updated');
}

/**
 * Configure signing configs in build.gradle
 */
function configureSigningConfigs(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const rn = configLoader.getReactNative();
  const signing = rn.signing?.android;

  if (!signing) {
    logger.info('No signing configuration provided, skipping');
    return;
  }

  logger.subsection('Configuring Android Signing');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'android', 'app', 'build.gradle');
  const gradlePath = path.join(outputDir, 'android', 'app', 'build.gradle');
  let content = fs.readFile(sourcePath);

  // Generate signing configs
  let signingConfigs = '    signingConfigs {\n';
  signingConfigs += '        debug {\n';
  signingConfigs += "            storeFile file('debug.keystore')\n";
  signingConfigs += "            storePassword 'android'\n";
  signingConfigs += "            keyAlias 'androiddebugkey'\n";
  signingConfigs += "            keyPassword 'android'\n";
  signingConfigs += '        }\n';

  const flavors = configLoader.getFlavors();
  for (const flavor of flavors) {
    const config = signing[flavor];
    if (config) {
      signingConfigs += `        ${flavor} {\n`;

      if (config.storeFile) {
        const storeFile = config.storeFile.startsWith('ENV:')
          ? `file(System.getenv("${config.storeFile.slice(4)}"))`
          : `file("${config.storeFile}")`;
        signingConfigs += `            storeFile ${storeFile}\n`;
      }

      if (config.storePassword) {
        const storePassword = config.storePassword.startsWith('ENV:')
          ? `System.getenv("${config.storePassword.slice(4)}")`
          : `"${config.storePassword}"`;
        signingConfigs += `            storePassword ${storePassword}\n`;
      }

      if (config.keyAlias) {
        const keyAlias = config.keyAlias.startsWith('ENV:')
          ? `System.getenv("${config.keyAlias.slice(4)}")`
          : `"${config.keyAlias}"`;
        signingConfigs += `            keyAlias ${keyAlias}\n`;
      }

      if (config.keyPassword) {
        const keyPassword = config.keyPassword.startsWith('ENV:')
          ? `System.getenv("${config.keyPassword.slice(4)}")`
          : `"${config.keyPassword}"`;
        signingConfigs += `            keyPassword ${keyPassword}\n`;
      }

      signingConfigs += `        }\n`;
    }
  }

  signingConfigs += '    }\n';

  // Replace existing signingConfigs block
  const signingRegex = /signingConfigs\s*\{[\s\S]*?\n\s{4}\}/;
  if (signingRegex.test(content)) {
    content = content.replace(signingRegex, signingConfigs.trim());
  }

  fs.writeFile(gradlePath, content);
  logger.success('Signing configuration updated');
}

module.exports = {
  configureGradle,
  updateRootGradle,
  refactorPackagePaths,
  updateAndroidManifests,
  copyFirebaseFiles,
  copyLauncherIcons,
  updateFlavorStrings,
  configureSigningConfigs
};
