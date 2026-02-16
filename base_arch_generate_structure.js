const fs = require("fs")
const path = require("path")

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
    console.log("created", dir)
  } else {
    console.log("exists", dir)
  }
}

const folders = [
  // base architectures
  "basearch_flutter",
  "basearch_rn",

  // flutter resources
  "res_flutter",
  "res_flutter/config",

  "res_flutter/firebase/dev",
  "res_flutter/firebase/stage",
  "res_flutter/firebase/prod",

  "res_flutter/env",

  // flutter icons android
  "res_flutter/icons/dev/android/mipmap-mdpi",
  "res_flutter/icons/dev/android/mipmap-hdpi",
  "res_flutter/icons/dev/android/mipmap-xhdpi",
  "res_flutter/icons/dev/android/mipmap-xxhdpi",
  "res_flutter/icons/dev/android/mipmap-xxxhdpi",
  "res_flutter/icons/dev/android/mipmap-anydpi-v26",

  "res_flutter/icons/stage/android/mipmap-mdpi",
  "res_flutter/icons/stage/android/mipmap-hdpi",
  "res_flutter/icons/stage/android/mipmap-xhdpi",
  "res_flutter/icons/stage/android/mipmap-xxhdpi",
  "res_flutter/icons/stage/android/mipmap-xxxhdpi",
  "res_flutter/icons/stage/android/mipmap-anydpi-v26",

  "res_flutter/icons/prod/android/mipmap-mdpi",
  "res_flutter/icons/prod/android/mipmap-hdpi",
  "res_flutter/icons/prod/android/mipmap-xhdpi",
  "res_flutter/icons/prod/android/mipmap-xxhdpi",
  "res_flutter/icons/prod/android/mipmap-xxxhdpi",
  "res_flutter/icons/prod/android/mipmap-anydpi-v26",

  // flutter icons ios
  "res_flutter/icons/dev/ios/AppIcon.appiconset",
  "res_flutter/icons/stage/ios/AppIcon.appiconset",
  "res_flutter/icons/prod/ios/AppIcon.appiconset",

  "res_flutter/assets/common",

  "res_flutter/signing/android/dev",
  "res_flutter/signing/android/stage",
  "res_flutter/signing/android/prod",
  "res_flutter/signing/ios/dev",
  "res_flutter/signing/ios/stage",
  "res_flutter/signing/ios/prod",

  // react native resources
  "res_rn",

  "res_rn/firebase/dev",
  "res_rn/firebase/stage",
  "res_rn/firebase/prod",

  "res_rn/env",

  // rn icons android
  "res_rn/icons/dev/android/mipmap-mdpi",
  "res_rn/icons/dev/android/mipmap-hdpi",
  "res_rn/icons/dev/android/mipmap-xhdpi",
  "res_rn/icons/dev/android/mipmap-xxhdpi",
  "res_rn/icons/dev/android/mipmap-xxxhdpi",
  "res_rn/icons/dev/android/mipmap-anydpi-v26",

  "res_rn/icons/stage/android/mipmap-mdpi",
  "res_rn/icons/stage/android/mipmap-hdpi",
  "res_rn/icons/stage/android/mipmap-xhdpi",
  "res_rn/icons/stage/android/mipmap-xxhdpi",
  "res_rn/icons/stage/android/mipmap-xxxhdpi",
  "res_rn/icons/stage/android/mipmap-anydpi-v26",

  "res_rn/icons/prod/android/mipmap-mdpi",
  "res_rn/icons/prod/android/mipmap-hdpi",
  "res_rn/icons/prod/android/mipmap-xhdpi",
  "res_rn/icons/prod/android/mipmap-xxhdpi",
  "res_rn/icons/prod/android/mipmap-xxxhdpi",
  "res_rn/icons/prod/android/mipmap-anydpi-v26",

  // rn icons ios
  "res_rn/icons/dev/ios/AppIcon.appiconset",
  "res_rn/icons/stage/ios/AppIcon.appiconset",
  "res_rn/icons/prod/ios/AppIcon.appiconset",

  "res_rn/signing/android/dev",
  "res_rn/signing/android/stage",
  "res_rn/signing/android/prod",
  "res_rn/signing/ios/dev",
  "res_rn/signing/ios/stage",
  "res_rn/signing/ios/prod"
]

folders.forEach(folder => {
  ensureDir(path.join(process.cwd(), folder))
})

console.log("full structure ready")
