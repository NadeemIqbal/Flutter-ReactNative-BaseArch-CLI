/**
 * Flutter project setup
 * Handles cloning base architecture and updating project files
 */

const path = require('path');
const { getFSWrapper } = require('../core/fs-wrapper');
const { getLogger } = require('../core/logger');

/**
 * Clone Flutter base architecture to output directory
 */
function cloneBaseArchitecture(configLoader) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Cloning Flutter Base Architecture');

  const baseArchPath = configLoader.getFlutterBaseArchPath();
  const projectPath = path.join(baseArchPath, 'base_project_flutter');
  const outputDir = configLoader.getFlutterOutputDir();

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
  fs.copyDir(projectPath, outputDir, {
    exclude: ['.git', 'node_modules', '.dart_tool', 'build', '.idea']
  });

  logger.success('Base architecture cloned');
  return outputDir;
}

/**
 * Update pubspec.yaml with project name
 */
function updatePubspec(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating pubspec.yaml');

  const meta = configLoader.getMeta();
  const pubspecPath = path.join(outputDir, 'pubspec.yaml');

  // Convert project name to valid Dart package name (lowercase, underscores)
  const packageName = meta.projectName.toLowerCase().replace(/[^a-z0-9]/g, '_');

  // replaceInFile handles dry-run mode internally
  fs.replaceInFile(pubspecPath, /^name:\s*.+$/m, `name: ${packageName}`);
  fs.replaceInFile(pubspecPath, /^description:\s*.+$/m, `description: "${meta.projectName} Flutter application"`);

  logger.success(`Updated pubspec.yaml with name: ${packageName}`);
}

/**
 * Create flavor-specific main entry points
 */
function createFlavorEntryPoints(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Creating Flavor Entry Points');

  const flavors = configLoader.getFlavors();
  const libDir = path.join(outputDir, 'lib');

  for (const flavor of flavors) {
    const envFileName = `.env.${flavor}`;
    const mainFileName = `main_${flavor}.dart`;
    const mainFilePath = path.join(libDir, mainFileName);

    const content = generateFlavorMain(flavor, envFileName, configLoader);
    fs.writeFile(mainFilePath, content);

    logger.info(`Created ${mainFileName}`);
  }

  logger.success('Flavor entry points created');
}

/**
 * Generate main_<flavor>.dart content
 */
function generateFlavorMain(flavor, envFileName, configLoader) {
  const common = configLoader.getCommon();
  const appName = common.appDisplayName?.[flavor] || 'App';

  return `import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'app.dart';
import 'core/constants/app_colors.dart';
import 'core/di/di.dart';

/// Entry point for ${flavor} flavor
/// App Name: ${appName}
void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await EasyLocalization.ensureInitialized();

  FocusManager.instance.primaryFocus?.unfocus();
  SystemChannels.textInput.invokeMethod('TextInput.hide');

  SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);

  // Load flavor-specific environment
  await dotenv.load(fileName: "${envFileName}");
  await AppInitializer().init();
  await ScreenUtil.ensureScreenSize();

  runApp(
    EasyLocalization(
      supportedLocales: const [
        Locale('en'),
        Locale('ar'),
      ],
      path: 'assets/translations',
      fallbackLocale: const Locale('en'),
      child: const MyApp(),
    ),
  );

  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: AppColors.blackColor,
    systemNavigationBarColor: AppColors.blackColor,
    statusBarIconBrightness: Brightness.light,
    systemNavigationBarIconBrightness: Brightness.light,
  ));
}
`;
}

/**
 * Update main.dart to be a default entry point
 */
function updateMainDart(configLoader, outputDir) {
  const fs = getFSWrapper();
  const logger = getLogger();

  logger.subsection('Updating main.dart');

  const mainPath = path.join(outputDir, 'lib', 'main.dart');
  const defaultFlavor = configLoader.getFlavors()[0] || 'dev';

  // Read from source base architecture (works for both dry-run and real mode)
  const baseArchPath = configLoader.getFlutterBaseArchPath();
  const sourcePath = path.join(baseArchPath, 'base_project_flutter', 'lib', 'main.dart');
  const content = fs.readFile(sourcePath);

  const updatedContent = `// Default entry point - for flavor-specific builds, use main_<flavor>.dart
// Default flavor: ${defaultFlavor}
${content}`;

  fs.writeFile(mainPath, updatedContent);
  logger.success('Updated main.dart');
}

module.exports = {
  cloneBaseArchitecture,
  updatePubspec,
  createFlavorEntryPoints,
  updateMainDart
};
