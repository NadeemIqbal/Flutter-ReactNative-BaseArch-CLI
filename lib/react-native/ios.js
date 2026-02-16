/**
 * React Native iOS setup
 * Handles Xcode project configuration, Firebase, and icons
 */

const path = require('path');
const { getFSWrapper } = require('../core/fs-wrapper');
const { getLogger } = require('../core/logger');

/**
 * Configure iOS project.pbxproj
 */
function configureXcodeProject(configLoader, outputDir, appName) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Configuring iOS Xcode Project');

  const rn = configLoader.getReactNative();
  const ios = rn.ios || {};
  const flavors = configLoader.getFlavors();

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourceIosDir = path.join(baseArchPath, 'ios');
  const sourceXcodeprojDir = findXcodeproj(fs, sourceIosDir);

  if (!sourceXcodeprojDir) {
    logger.warn('Xcode project not found, skipping iOS configuration');
    return;
  }

  const sourcePbxprojPath = path.join(sourceXcodeprojDir, 'project.pbxproj');
  const destIosDir = path.join(outputDir, 'ios');
  const destXcodeprojDir = findXcodeproj(fs, sourceIosDir); // Use source structure
  const pbxprojPath = path.join(destIosDir, path.basename(sourceXcodeprojDir), 'project.pbxproj');

  if (!fs.exists(sourcePbxprojPath)) {
    logger.warn('project.pbxproj not found');
    return;
  }

  let content = fs.readFile(sourcePbxprojPath);

  // Update deployment target
  if (ios.deploymentTarget) {
    content = content.replace(
      /IPHONEOS_DEPLOYMENT_TARGET = [\d.]+;/g,
      `IPHONEOS_DEPLOYMENT_TARGET = ${ios.deploymentTarget};`
    );
  }

  // Update team ID
  if (ios.teamId) {
    if (content.includes('DEVELOPMENT_TEAM')) {
      content = content.replace(
        /DEVELOPMENT_TEAM = [^;]*;/g,
        `DEVELOPMENT_TEAM = ${ios.teamId};`
      );
    } else {
      content = content.replace(
        /(buildSettings = \{)/g,
        `$1\n\t\t\t\tDEVELOPMENT_TEAM = ${ios.teamId};`
      );
    }
  }

  // Update bundle identifiers for different targets
  const baseBundleId = ios.baseBundleId || 'com.example.app';

  // Update PRODUCT_BUNDLE_IDENTIFIER for main target
  // We need to handle different targets (Dev, Stage, Prod)
  for (const flavor of flavors) {
    const bundleId = configLoader.getReactNativeBundleId(flavor);
    const targetPattern = getTargetPattern(flavor);

    // Update bundle ID for flavor-specific targets
    const bundleIdRegex = new RegExp(
      `(${targetPattern}[\\s\\S]*?PRODUCT_BUNDLE_IDENTIFIER = )[^;]+;`,
      'g'
    );

    if (bundleIdRegex.test(content)) {
      content = content.replace(bundleIdRegex, `$1${bundleId};`);
    }
  }

  // Also update the base bundle ID
  content = content.replace(
    /PRODUCT_BUNDLE_IDENTIFIER = com\.reactnativeboilerplate[^;]*;/g,
    `PRODUCT_BUNDLE_IDENTIFIER = ${baseBundleId};`
  );

  fs.writeFile(pbxprojPath, content);
  logger.success('Xcode project configuration updated');
}

/**
 * Find xcodeproj directory
 */
function findXcodeproj(fs, iosDir) {
  if (!fs.exists(iosDir)) return null;

  const entries = fs.listDir(iosDir, { dirsOnly: true });
  const xcodeproj = entries.find(e => e.name.endsWith('.xcodeproj'));

  return xcodeproj ? xcodeproj.path : null;
}

/**
 * Get target pattern for flavor
 */
function getTargetPattern(flavor) {
  const patterns = {
    'dev': 'RNBoilerplate-Dev|Dev',
    'stage': 'RNBoilerplate-Stage|Stage',
    'prod': 'RNBoilerplate-Prod|Prod'
  };
  return patterns[flavor] || flavor;
}

/**
 * Copy Firebase plist files per flavor
 */
function copyFirebaseFiles(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const rn = configLoader.getReactNative();
  if (!rn.features?.useFirebase) {
    logger.info('Firebase disabled, skipping iOS Firebase file copy');
    return;
  }

  logger.subsection('Copying iOS Firebase Files');

  const flavors = configLoader.getFlavors();
  const iosDir = path.join(outputDir, 'ios');

  // Create GoogleService directory structure
  const googleServiceDir = path.join(iosDir, 'GoogleService');
  fs.mkdir(googleServiceDir);

  for (const flavor of flavors) {
    const firebaseSrc = rn.firebase?.ios?.[flavor];

    if (firebaseSrc) {
      const srcPath = configLoader.resolvePath(firebaseSrc);

      // Create flavor directory
      const flavorDir = path.join(googleServiceDir, flavor);
      fs.mkdir(flavorDir);

      const destPath = path.join(flavorDir, 'GoogleService-Info.plist');

      if (fs.exists(srcPath)) {
        fs.copyFile(srcPath, destPath);
        logger.info(`Copied Firebase plist for ${flavor}`);
      } else {
        logger.warn(`Firebase plist not found for ${flavor}: ${srcPath}`);
      }
    }
  }

  logger.success('Firebase files copied');
}

/**
 * Copy app icons per flavor
 */
function copyAppIcons(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const rn = configLoader.getReactNative();
  if (!rn.features?.useCustomIcons) {
    logger.info('Custom icons disabled, skipping iOS icon copy');
    return;
  }

  logger.subsection('Copying iOS App Icons');

  const flavors = configLoader.getFlavors();
  const iosDir = path.join(outputDir, 'ios');

  // Find the main app directory (ReactNativeBoilerPlate or similar)
  const appDir = findAppDirectory(fs, iosDir);
  if (!appDir) {
    logger.warn('iOS app directory not found, skipping icon copy');
    return;
  }

  const imagesXcassets = path.join(appDir, 'Images.xcassets');

  for (const flavor of flavors) {
    const iconSrc = rn.icons?.ios?.[flavor];
    if (!iconSrc) continue;

    const srcPath = configLoader.resolvePath(iconSrc);

    // For the default/prod flavor, replace AppIcon.appiconset
    if (flavor === 'prod' || flavor === flavors[0]) {
      const destPath = path.join(imagesXcassets, 'AppIcon.appiconset');
      if (fs.exists(srcPath)) {
        if (fs.exists(destPath)) {
          fs.delete(destPath);
        }
        fs.copyDir(srcPath, destPath);
        logger.info(`Copied default app icons from ${flavor}`);
      }
    }

    // Also create flavor-specific icon sets
    const flavorIconSet = path.join(imagesXcassets, `AppIcon-${flavor}.appiconset`);
    if (fs.exists(srcPath)) {
      fs.copyDir(srcPath, flavorIconSet);
      logger.info(`Copied app icons for ${flavor}`);
    }
  }

  logger.success('App icons copied');
}

/**
 * Find the main app directory in iOS folder
 */
function findAppDirectory(fs, iosDir) {
  if (!fs.exists(iosDir)) return null;

  const entries = fs.listDir(iosDir, { dirsOnly: true });

  // Look for common app directory names
  const appDirNames = ['ReactNativeBoilerPlate', 'App', 'main'];

  for (const name of appDirNames) {
    const match = entries.find(e => e.name === name);
    if (match) return match.path;
  }

  // Look for any directory with Images.xcassets
  for (const entry of entries) {
    const imagesPath = path.join(entry.path, 'Images.xcassets');
    if (fs.exists(imagesPath)) {
      return entry.path;
    }
  }

  return null;
}

/**
 * Update Info.plist files
 */
function updateInfoPlists(configLoader, outputDir, appName) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating iOS Info.plist Files');

  const rn = configLoader.getReactNative();
  const common = configLoader.getCommon();

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourceIosDir = path.join(baseArchPath, 'ios');
  const destIosDir = path.join(outputDir, 'ios');

  // Find all Info.plist files from source
  const plistFiles = findInfoPlists(fs, sourceIosDir);

  for (const sourcePlistPath of plistFiles) {
    // Calculate destination path
    const relativePath = path.relative(sourceIosDir, sourcePlistPath);
    const destPlistPath = path.join(destIosDir, relativePath);

    let content = fs.readFile(sourcePlistPath);

    // Update CFBundleDisplayName
    const defaultName = common.appDisplayName?.prod || common.appDisplayName?.dev || appName;

    content = content.replace(
      /<key>CFBundleDisplayName<\/key>\s*<string>[^<]*<\/string>/,
      `<key>CFBundleDisplayName</key>\n\t<string>${defaultName}</string>`
    );

    // Update CFBundleName
    content = content.replace(
      /<key>CFBundleName<\/key>\s*<string>[^<]*<\/string>/,
      `<key>CFBundleName</key>\n\t<string>$(PRODUCT_NAME)</string>`
    );

    fs.writeFile(destPlistPath, content);
    logger.info(`Updated ${path.basename(destPlistPath)}`);
  }

  logger.success('Info.plist files updated');
}

/**
 * Find all Info.plist files in iOS directory
 */
function findInfoPlists(fs, iosDir) {
  const plists = [];

  if (!fs.exists(iosDir)) return plists;

  const entries = fs.listDir(iosDir, { recursive: true });

  for (const entry of entries) {
    if (!entry.isDirectory && entry.name === 'Info.plist') {
      plists.push(entry.path);
    }
  }

  return plists;
}

/**
 * Update Podfile with deployment target
 */
function updatePodfile(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating Podfile');

  const rn = configLoader.getReactNative();
  const ios = rn.ios || {};

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourcePodfilePath = path.join(baseArchPath, 'ios', 'Podfile');
  const podfilePath = path.join(outputDir, 'ios', 'Podfile');

  if (!fs.exists(sourcePodfilePath)) {
    logger.warn('Podfile not found');
    return;
  }

  let content = fs.readFile(sourcePodfilePath);

  // Update platform version
  if (ios.deploymentTarget) {
    content = content.replace(
      /platform :ios, '[\d.]+'/,
      `platform :ios, '${ios.deploymentTarget}'`
    );
  }

  fs.writeFile(podfilePath, content);
  logger.success('Podfile updated');
}

/**
 * Rename iOS project files and references
 */
function renameProject(configLoader, outputDir, appName) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating iOS Project References');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getReactNativeBaseArchPath();
  const sourceIosDir = path.join(baseArchPath, 'ios');
  const destIosDir = path.join(outputDir, 'ios');
  const oldName = 'ReactNativeBoilerPlate';

  // Update references in project.pbxproj
  const sourceXcodeprojDir = findXcodeproj(fs, sourceIosDir);
  if (sourceXcodeprojDir) {
    const sourcePbxprojPath = path.join(sourceXcodeprojDir, 'project.pbxproj');
    const destPbxprojPath = path.join(destIosDir, path.basename(sourceXcodeprojDir), 'project.pbxproj');
    if (fs.exists(sourcePbxprojPath)) {
      let content = fs.readFile(sourcePbxprojPath);
      content = content.split(oldName).join(appName);
      fs.writeFile(destPbxprojPath, content);
      logger.info('Updated project.pbxproj references');
    }
  }

  // Update Podfile references
  const sourcePodfilePath = path.join(sourceIosDir, 'Podfile');
  const destPodfilePath = path.join(destIosDir, 'Podfile');
  if (fs.exists(sourcePodfilePath)) {
    let content = fs.readFile(sourcePodfilePath);
    content = content.split(oldName).join(appName);
    fs.writeFile(destPodfilePath, content);
    logger.info('Updated Podfile references');
  }

  logger.success('iOS project references updated');
}

module.exports = {
  configureXcodeProject,
  copyFirebaseFiles,
  copyAppIcons,
  updateInfoPlists,
  updatePodfile,
  renameProject
};
