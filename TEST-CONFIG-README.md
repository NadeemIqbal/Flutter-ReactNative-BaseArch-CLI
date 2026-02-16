# Test Config Guide

## Quick Start

1. **Edit `test-config.json`** and replace the placeholders:

```json
{
  "flutter": {
    "baseArchPath": "https://YOUR_USERNAME:YOUR_TOKEN@bitbucket.org/YOUR_WORKSPACE/YOUR_FLUTTER_REPO.git",
    "baseArchBranch": "main"
  },
  "reactNative": {
    "baseArchPath": "https://YOUR_USERNAME:YOUR_TOKEN@bitbucket.org/YOUR_WORKSPACE/YOUR_RN_REPO.git",
    "baseArchBranch": "main"
  }
}
```

**Replace:**
- `YOUR_USERNAME` - Your Bitbucket username
- `YOUR_TOKEN` - Your Bitbucket App Password (not your account password!)
- `YOUR_WORKSPACE` - Your Bitbucket workspace name
- `YOUR_FLUTTER_REPO` - Your Flutter repository name (without .git)
- `YOUR_RN_REPO` - Your React Native repository name (without .git)
- `main` - Your branch name (can be `develop`, `master`, etc.)

## Test Commands

### 1. Test with Dry-Run (Safe - No Changes)
```bash
node setup-app.js --config test-config.json --dry-run
```

This will:
- Show what would be cloned
- Display URLs (with masked credentials)
- Show which branches would be used
- **Not** create any files or clone repositories

### 2. Test Actual Cloning
```bash
node setup-app.js --config test-config.json
```

This will:
- Clone both Flutter and React Native repositories
- Create the output projects
- Clean up temporary cloned directories

## Example

If your setup is:
- Username: `john.doe`
- Token: `abc123xyz`
- Workspace: `mycompany`
- Flutter repo: `flutter-base-arch`
- RN repo: `rn-base-arch`
- Branch: `develop`

Your config would be:
```json
{
  "flutter": {
    "baseArchPath": "https://john.doe:abc123xyz@bitbucket.org/mycompany/flutter-base-arch.git",
    "baseArchBranch": "develop"
  },
  "reactNative": {
    "baseArchPath": "https://john.doe:abc123xyz@bitbucket.org/mycompany/rn-base-arch.git",
    "baseArchBranch": "develop"
  }
}
```

## What to Expect

When you run the test, you should see:

```
Setup App CLI
Config file: D:\...\test-config.json

Configuration Summary
Project name: test_app
Output directory: test_output
Flavors: dev
Flutter enabled: true
React Native enabled: true

Validating Configuration
✓ Configuration validation passed

Flutter Setup
  Cloning Flutter Base Architecture
  Detected git URL for Flutter base architecture
  Cloning Repository from Bitbucket
  Repository: https://***:***@bitbucket.org/workspace/repo.git
  Branch/Tag: main
  Using embedded credentials from URL
  Cloning repository...
  ✓ Repository cloned successfully
  ✓ Base architecture cloned
  ... (rest of setup)

React Native Setup
  Cloning React Native Base Architecture
  Detected git URL for React Native base architecture
  ... (similar output)

Cleaning Up Cloned Directories
  Cleaning up cloned directory: ...
  ✓ Cleanup completed
```

## Troubleshooting

### Authentication Failed
- Verify your App Password is correct (not your account password)
- Check that credentials are properly formatted: `username:token@`
- For Bitbucket, create an App Password: Settings → Personal settings → App passwords

### Branch Not Found
- Verify the branch name exists in your repository
- Check case sensitivity (e.g., `main` vs `Main`)
- Try setting `baseArchBranch` to `null` to use default branch

### Repository Not Found
- Verify the URL is correct
- Check workspace and repository names
- Ensure you have access to the repository

## Test Only One Platform

To test only Flutter:
```json
{
  "flutter": { "enabled": true, ... },
  "reactNative": { "enabled": false }
}
```

To test only React Native:
```json
{
  "flutter": { "enabled": false },
  "reactNative": { "enabled": true, ... }
}
```

## Notes

- The test config uses minimal features (no Firebase, no custom icons, etc.) for faster testing
- Output will be in `test_output/` directory
- Temporary cloned folders are automatically cleaned up
- Use `--dry-run` first to verify everything looks correct
