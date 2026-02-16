/**
 * Flutter Android setup
 * Handles Gradle configuration, flavors, Firebase, and icons
 */

const path = require('path');
const { getFSWrapper } = require('../core/fs-wrapper');
const { getLogger } = require('../core/logger');

/**
 * Configure Android build.gradle with flavors
 */
function configureGradle(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Configuring Android Gradle');

  const flutter = configLoader.getFlutter();
  const flavors = configLoader.getFlavors();
  const meta = configLoader.getMeta();
  const android = flutter.android || {};

  const gradlePath = path.join(outputDir, 'android', 'app', 'build.gradle');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getFlutterBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'base_project_flutter', 'android', 'app', 'build.gradle');
  let content = fs.readFile(sourcePath);

  // Update namespace
  const packageName = meta.projectName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const baseAppId = android.baseApplicationId || 'com.example.app';
  content = content.replace(
    /namespace\s*=\s*"[^"]+"/,
    `namespace = "${baseAppId}"`
  );

  // Update SDK versions
  if (android.compileSdk) {
    content = content.replace(
      /compileSdk\s*=\s*\d+/,
      `compileSdk = ${android.compileSdk}`
    );
  }

  // Update defaultConfig
  content = content.replace(
    /applicationId\s*=\s*"[^"]+"/,
    `applicationId = "${baseAppId}"`
  );

  if (android.minSdk) {
    content = content.replace(
      /minSdk\s*=\s*\d+/,
      `minSdk = ${android.minSdk}`
    );
  }

  if (android.targetSdk) {
    content = content.replace(
      /targetSdk\s*=\s*\d+/,
      `targetSdk = ${android.targetSdk}`
    );
  }

  // Generate flavor dimensions and product flavors
  const flavorConfig = generateFlavorConfig(configLoader, flavors);

  // Insert flavor configuration before buildTypes
  const buildTypesIndex = content.indexOf('buildTypes {');
  if (buildTypesIndex !== -1) {
    content = content.slice(0, buildTypesIndex) + flavorConfig + '\n\n    ' + content.slice(buildTypesIndex);
  }

  fs.writeFile(gradlePath, content);
  logger.success('Gradle configuration updated');
}

/**
 * Generate Gradle flavor configuration
 */
function generateFlavorConfig(configLoader, flavors) {
  const flutter = configLoader.getFlutter();
  const android = flutter.android || {};
  const common = configLoader.getCommon();
  const baseAppId = android.baseApplicationId || 'com.example.app';

  let config = `    flavorDimensions "environment"
    productFlavors {`;

  for (const flavor of flavors) {
    const suffix = android.flavorSuffix?.[flavor] || '';
    const appId = baseAppId + suffix;
    const appName = common.appDisplayName?.[flavor] || 'App';

    config += `
        ${flavor} {
            dimension "environment"
            applicationId "${appId}"
            resValue "string", "app_name", "${appName}"
        }`;
  }

  config += `
    }`;

  return config;
}

/**
 * Create flavor source directories
 */
function createFlavorSourceSets(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Creating Android Flavor Source Sets');

  const flavors = configLoader.getFlavors();
  const srcDir = path.join(outputDir, 'android', 'app', 'src');

  for (const flavor of flavors) {
    const flavorDir = path.join(srcDir, flavor);
    const resDir = path.join(flavorDir, 'res');
    const valuesDir = path.join(resDir, 'values');

    fs.mkdir(flavorDir);
    fs.mkdir(resDir);
    fs.mkdir(valuesDir);

    // Create strings.xml with app name
    const common = configLoader.getCommon();
    const appName = common.appDisplayName?.[flavor] || 'App';
    const stringsContent = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${appName}</string>
</resources>`;

    fs.writeFile(path.join(valuesDir, 'strings.xml'), stringsContent);

    logger.info(`Created source set for flavor: ${flavor}`);
  }

  logger.success('Flavor source sets created');
}

/**
 * Copy Firebase configuration files per flavor
 */
function copyFirebaseFiles(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const flutter = configLoader.getFlutter();
  if (!flutter.features?.useFirebase) {
    logger.info('Firebase disabled, skipping Firebase file copy');
    return;
  }

  logger.subsection('Copying Android Firebase Files');

  const flavors = configLoader.getFlavors();
  const srcDir = path.join(outputDir, 'android', 'app', 'src');

  for (const flavor of flavors) {
    const firebaseSrc = flutter.firebase?.android?.[flavor];
    if (firebaseSrc) {
      const srcPath = configLoader.resolvePath(firebaseSrc);
      const destPath = path.join(srcDir, flavor, 'google-services.json');

      if (fs.exists(srcPath)) {
        fs.copyFile(srcPath, destPath);
        logger.info(`Copied Firebase config for ${flavor}`);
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

  const flutter = configLoader.getFlutter();
  if (!flutter.features?.useCustomIcons) {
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
    const iconSrcBase = flutter.icons?.android?.[flavor];
    if (!iconSrcBase) continue;

    const iconSrcPath = configLoader.resolvePath(iconSrcBase);
    const flavorResDir = path.join(srcDir, flavor, 'res');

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
 * Update Android manifest with app name placeholder
 */
function updateAndroidManifest(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating Android Manifest');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getFlutterBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'base_project_flutter', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  const manifestPath = path.join(outputDir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');

  if (fs.exists(sourcePath)) {
    let content = fs.readFile(sourcePath);
    // Update android:label to use string resource
    content = content.replace(/android:label="[^"]*"/, 'android:label="@string/app_name"');
    fs.writeFile(manifestPath, content);
    logger.success('Android manifest updated');
  }
}

/**
 * Configure signing configs in build.gradle
 */
function configureSigningConfigs(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const flutter = configLoader.getFlutter();
  const signing = flutter.signing?.android;

  if (!signing) {
    logger.info('No signing configuration provided, skipping');
    return;
  }

  logger.subsection('Configuring Android Signing');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getFlutterBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'base_project_flutter', 'android', 'app', 'build.gradle');
  const gradlePath = path.join(outputDir, 'android', 'app', 'build.gradle');
  let content = fs.readFile(sourcePath);

  // Generate signing configs
  let signingConfigs = '    signingConfigs {\n';
  signingConfigs += '        debug {\n';
  signingConfigs += '            // Debug signing config\n';
  signingConfigs += '        }\n';

  const flavors = configLoader.getFlavors();
  for (const flavor of flavors) {
    const config = signing[flavor];
    if (config) {
      signingConfigs += `        ${flavor} {\n`;
      
      if (config.storeFile) {
        // Handle ENV: prefix for environment variables
        const storeFile = config.storeFile.startsWith('ENV:') 
          ? `System.getenv("${config.storeFile.slice(4)}")` 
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

  // Insert signing configs before buildTypes
  const buildTypesIndex = content.indexOf('buildTypes {');
  if (buildTypesIndex !== -1) {
    content = content.slice(0, buildTypesIndex) + signingConfigs + '\n    ' + content.slice(buildTypesIndex);
  }

  fs.writeFile(gradlePath, content);
  logger.success('Signing configuration added');
}

module.exports = {
  configureGradle,
  createFlavorSourceSets,
  copyFirebaseFiles,
  copyLauncherIcons,
  updateAndroidManifest,
  configureSigningConfigs
};
