/**
 * Flutter iOS setup
 * Handles Xcode project configuration, schemes, Firebase, and icons
 */

const path = require('path');
const { getFSWrapper } = require('../core/fs-wrapper');
const { getLogger } = require('../core/logger');

/**
 * Configure iOS project.pbxproj with flavors
 */
function configureXcodeProject(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Configuring iOS Xcode Project');

  const flutter = configLoader.getFlutter();
  const ios = flutter.ios || {};
  const flavors = configLoader.getFlavors();

  const pbxprojPath = path.join(outputDir, 'ios', 'Runner.xcodeproj', 'project.pbxproj');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getFlutterBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'base_project_flutter', 'ios', 'Runner.xcodeproj', 'project.pbxproj');

  if (!fs.exists(sourcePath)) {
    logger.warn('project.pbxproj not found, skipping Xcode configuration');
    return;
  }

  let content = fs.readFile(sourcePath);

  // Update deployment target
  if (ios.deploymentTarget) {
    content = content.replace(
      /IPHONEOS_DEPLOYMENT_TARGET = [\d.]+;/g,
      `IPHONEOS_DEPLOYMENT_TARGET = ${ios.deploymentTarget};`
    );
  }

  // Update team ID
  if (ios.teamId) {
    // Add DEVELOPMENT_TEAM if not present, or update existing
    if (content.includes('DEVELOPMENT_TEAM')) {
      content = content.replace(
        /DEVELOPMENT_TEAM = [^;]*;/g,
        `DEVELOPMENT_TEAM = ${ios.teamId};`
      );
    } else {
      // Add DEVELOPMENT_TEAM to build settings
      content = content.replace(
        /(buildSettings = \{)/g,
        `$1\n\t\t\t\tDEVELOPMENT_TEAM = ${ios.teamId};`
      );
    }
  }

  // Update bundle identifiers for each configuration
  // We need to create build configurations for each flavor
  const baseBundleId = ios.baseBundleId || 'com.example.app';

  // Update existing PRODUCT_BUNDLE_IDENTIFIER entries
  // For Flutter, we'll use the base bundle ID and handle flavors via scheme
  content = content.replace(
    /PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g,
    `PRODUCT_BUNDLE_IDENTIFIER = ${baseBundleId};`
  );

  fs.writeFile(pbxprojPath, content);
  logger.success('Xcode project configuration updated');
}

/**
 * Create Xcode schemes for each flavor
 */
function createXcodeSchemes(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Creating iOS Xcode Schemes');

  const flavors = configLoader.getFlavors();
  const schemesDir = path.join(outputDir, 'ios', 'Runner.xcodeproj', 'xcshareddata', 'xcschemes');

  // Ensure schemes directory exists
  fs.mkdir(schemesDir);

  // Read the default Runner scheme if it exists
  const defaultSchemePath = path.join(schemesDir, 'Runner.xcscheme');
  let schemeTemplate = '';

  if (fs.exists(defaultSchemePath)) {
    schemeTemplate = fs.readFile(defaultSchemePath);
  } else {
    // Create a basic scheme template
    schemeTemplate = generateBasicSchemeTemplate();
  }

  for (const flavor of flavors) {
    const schemeName = `Runner-${flavor}`;
    const schemePath = path.join(schemesDir, `${schemeName}.xcscheme`);

    // Create flavor-specific scheme
    let schemeContent = schemeTemplate;
    
    // Update build configuration names if needed
    // For Flutter, we typically use Debug/Release/Profile configurations
    // The flavor is handled via the entry point (main_<flavor>.dart)

    fs.writeFile(schemePath, schemeContent);
    logger.info(`Created scheme: ${schemeName}`);
  }

  logger.success('Xcode schemes created');
}

/**
 * Generate a basic Xcode scheme template
 */
function generateBasicSchemeTemplate() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Scheme
   LastUpgradeVersion = "1510"
   version = "1.7">
   <BuildAction
      parallelizeBuildables = "YES"
      buildImplicitDependencies = "YES">
      <BuildActionEntries>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "YES"
            buildForProfiling = "YES"
            buildForArchiving = "YES"
            buildForAnalyzing = "YES">
            <BuildableReference
               BuildableIdentifier = "primary"
               BlueprintIdentifier = "97C146ED1CF9000F007C117D"
               BuildableName = "Runner.app"
               BlueprintName = "Runner"
               ReferencedContainer = "container:Runner.xcodeproj">
            </BuildableReference>
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      shouldUseLaunchSchemeArgsEnv = "YES"
      shouldAutocreateTestPlan = "YES">
   </TestAction>
   <LaunchAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      launchStyle = "0"
      useCustomWorkingDirectory = "NO"
      ignoresPersistentStateOnLaunch = "NO"
      debugDocumentVersioning = "YES"
      debugServiceExtension = "internal"
      allowLocationSimulation = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         <BuildableReference
            BuildableIdentifier = "primary"
            BlueprintIdentifier = "97C146ED1CF9000F007C117D"
            BuildableName = "Runner.app"
            BlueprintName = "Runner"
            ReferencedContainer = "container:Runner.xcodeproj">
         </BuildableReference>
      </BuildableProductRunnable>
   </LaunchAction>
   <ProfileAction
      buildConfiguration = "Profile"
      shouldUseLaunchSchemeArgsEnv = "YES"
      savedToolIdentifier = ""
      useCustomWorkingDirectory = "NO"
      debugDocumentVersioning = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         <BuildableReference
            BuildableIdentifier = "primary"
            BlueprintIdentifier = "97C146ED1CF9000F007C117D"
            BuildableName = "Runner.app"
            BlueprintName = "Runner"
            ReferencedContainer = "container:Runner.xcodeproj">
         </BuildableReference>
      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction
      buildConfiguration = "Debug">
   </AnalyzeAction>
   <ArchiveAction
      buildConfiguration = "Release"
      revealArchiveInOrganizer = "YES">
   </ArchiveAction>
</Scheme>`;
}

/**
 * Copy Firebase plist files per flavor
 */
function copyFirebaseFiles(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  const flutter = configLoader.getFlutter();
  if (!flutter.features?.useFirebase) {
    logger.info('Firebase disabled, skipping iOS Firebase file copy');
    return;
  }

  logger.subsection('Copying iOS Firebase Files');

  const flavors = configLoader.getFlavors();
  const runnerDir = path.join(outputDir, 'ios', 'Runner');

  // Create Firebase directory for flavor-specific plists
  const firebaseDir = path.join(outputDir, 'ios', 'Firebase');
  fs.mkdir(firebaseDir);

  for (const flavor of flavors) {
    const firebaseSrc = flutter.firebase?.ios?.[flavor];
    if (firebaseSrc) {
      const srcPath = configLoader.resolvePath(firebaseSrc);
      
      // Copy to flavor-specific directory
      const flavorDir = path.join(firebaseDir, flavor);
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

  // Copy default (prod or first flavor) to Runner directory
  const defaultFlavor = flavors.includes('prod') ? 'prod' : flavors[0];
  const defaultSrc = flutter.firebase?.ios?.[defaultFlavor];
  if (defaultSrc) {
    const srcPath = configLoader.resolvePath(defaultSrc);
    const destPath = path.join(runnerDir, 'GoogleService-Info.plist');
    if (fs.exists(srcPath)) {
      fs.copyFile(srcPath, destPath);
      logger.info(`Copied default Firebase plist from ${defaultFlavor}`);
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

  const flutter = configLoader.getFlutter();
  if (!flutter.features?.useCustomIcons) {
    logger.info('Custom icons disabled, skipping iOS icon copy');
    return;
  }

  logger.subsection('Copying iOS App Icons');

  const flavors = configLoader.getFlavors();
  const assetsDir = path.join(outputDir, 'ios', 'Runner', 'Assets.xcassets');

  for (const flavor of flavors) {
    const iconSrc = flutter.icons?.ios?.[flavor];
    if (!iconSrc) continue;

    const srcPath = configLoader.resolvePath(iconSrc);
    
    // For Flutter, we'll copy icons to flavor-specific asset catalogs
    // or replace the default AppIcon.appiconset for the default flavor
    if (flavor === 'prod' || flavor === flavors[0]) {
      // Replace default icons
      const destPath = path.join(assetsDir, 'AppIcon.appiconset');
      if (fs.exists(srcPath)) {
        // Remove existing and copy new
        if (fs.exists(destPath)) {
          fs.delete(destPath);
        }
        fs.copyDir(srcPath, destPath);
        logger.info(`Copied default app icons from ${flavor}`);
      }
    }

    // Also create flavor-specific icon sets
    const flavorIconSet = path.join(assetsDir, `AppIcon-${flavor}.appiconset`);
    if (fs.exists(srcPath)) {
      fs.copyDir(srcPath, flavorIconSet);
      logger.info(`Copied app icons for ${flavor}`);
    }
  }

  logger.success('App icons copied');
}

/**
 * Update Info.plist with app configuration
 */
function updateInfoPlist(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating iOS Info.plist');

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getFlutterBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'base_project_flutter', 'ios', 'Runner', 'Info.plist');
  const infoPlistPath = path.join(outputDir, 'ios', 'Runner', 'Info.plist');

  if (!fs.exists(sourcePath)) {
    logger.warn('Info.plist not found, skipping');
    return;
  }

  let content = fs.readFile(sourcePath);

  // Update CFBundleDisplayName to use variable
  // This allows runtime configuration based on scheme
  const common = configLoader.getCommon();
  const defaultName = common.appDisplayName?.prod || common.appDisplayName?.dev || 'App';

  // Update display name
  content = content.replace(
    /<key>CFBundleDisplayName<\/key>\s*<string>[^<]*<\/string>/,
    `<key>CFBundleDisplayName</key>\n\t<string>${defaultName}</string>`
  );

  fs.writeFile(infoPlistPath, content);
  logger.success('Info.plist updated');
}

/**
 * Create build configuration xcconfig files for flavors
 */
function createFlavorConfigs(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Creating iOS Flavor Configurations');

  const flutter = configLoader.getFlutter();
  const ios = flutter.ios || {};
  const flavors = configLoader.getFlavors();
  const common = configLoader.getCommon();

  const flutterDir = path.join(outputDir, 'ios', 'Flutter');

  for (const flavor of flavors) {
    const bundleId = configLoader.getFlutterBundleId(flavor);
    const appName = common.appDisplayName?.[flavor] || 'App';

    // Create flavor-specific xcconfig
    const configContent = `// Flavor configuration for ${flavor}
// Generated by setup-app.js

PRODUCT_BUNDLE_IDENTIFIER = ${bundleId}
PRODUCT_NAME = ${appName}
FLUTTER_TARGET = lib/main_${flavor}.dart
`;

    const configPath = path.join(flutterDir, `${flavor}.xcconfig`);
    fs.writeFile(configPath, configContent);
    logger.info(`Created ${flavor}.xcconfig`);
  }

  logger.success('Flavor configurations created');
}

module.exports = {
  configureXcodeProject,
  createXcodeSchemes,
  copyFirebaseFiles,
  copyAppIcons,
  updateInfoPlist,
  createFlavorConfigs
};
