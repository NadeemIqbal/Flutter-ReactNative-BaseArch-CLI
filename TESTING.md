# Testing Git Clone Functionality

## Step 1: Prepare Your Config

Update your `config.json` with your Bitbucket repository details:

```json
{
  "flutter": {
    "enabled": true,
    "baseArchPath": "https://username:token@bitbucket.org/workspace/repo.git",
    "baseArchBranch": "main",
    "resourcePath": "res_flutter"
  }
}
```

**Important:**
- Replace `username` with your Bitbucket username
- Replace `token` with your Bitbucket App Password (not your account password)
- Replace `workspace/repo.git` with your actual workspace and repository
- Replace `main` with your desired branch name

## Step 2: Test with Dry-Run Mode (Recommended First)

Test without actually cloning or creating files:

```bash
node setup-app.js --dry-run
```

This will:
- Show what would be cloned
- Display the repository URL (with masked credentials)
- Show which branch would be used
- Not create any files or clone repositories
- Not clean up anything (since nothing was created)

**Expected Output:**
```
[DRY RUN] Would clone https://***:***@bitbucket.org/workspace/repo.git (branch: main)
```

## Step 3: Test Actual Cloning

Once dry-run looks good, test the actual cloning:

```bash
node setup-app.js
```

This will:
- Clone the repository to a temporary directory
- Use the cloned code for setup
- Create your output project
- Clean up the temporary cloned directory

## Step 4: Verify the Clone Worked

Check the logs for:
- ✅ "Repository cloned successfully"
- ✅ "Cloning Repository from Bitbucket"
- ✅ "Branch/Tag: [your-branch-name]"
- ✅ "Cleaning up cloned directory"

## Step 5: Test Different Scenarios

### Test with Different Branch

```json
"baseArchBranch": "develop"
```

### Test with SSH (if you have SSH keys configured)

```json
"baseArchPath": "git@bitbucket.org:workspace/repo.git",
"baseArchBranch": "main"
```

### Test with Environment Variables

Instead of embedding credentials in URL:

```json
"baseArchPath": "https://bitbucket.org/workspace/repo.git",
"baseArchBranch": "main",
"baseArchUsername": "ENV:GIT_USERNAME",
"baseArchPassword": "ENV:GIT_TOKEN"
```

Then set environment variables:
```bash
export GIT_USERNAME=your-username
export GIT_TOKEN=your-app-password
node setup-app.js
```

## Troubleshooting

### Error: "Authentication failed"

**Solutions:**
1. Verify your Bitbucket App Password is correct (not your account password)
2. Check that credentials are properly embedded in URL format: `https://user:token@host`
3. For SSH, ensure your SSH key is added to Bitbucket and `ssh-agent` is running

### Error: "Failed to clone repository"

**Check:**
1. Repository URL is correct
2. Repository exists and is accessible
3. Branch name exists in the repository
4. You have permission to access the repository

### Error: "Branch not found"

**Solutions:**
1. Verify the branch name is correct (case-sensitive)
2. Try using the default branch (set `baseArchBranch` to `null`)
3. List branches: `git ls-remote --heads <repo-url>`

### Test Git Access Manually

Before testing in the tool, verify you can clone manually:

```bash
# Test HTTPS with embedded credentials
git clone --depth 1 --branch main https://username:token@bitbucket.org/workspace/repo.git test-clone

# Test SSH
git clone --depth 1 --branch main git@bitbucket.org:workspace/repo.git test-clone

# Clean up test
rm -rf test-clone
```

## Quick Test Checklist

- [ ] Config file has correct repository URL
- [ ] Credentials are embedded in URL (or environment variables set)
- [ ] Branch name is specified (or null for default)
- [ ] Dry-run test passes
- [ ] Actual clone test passes
- [ ] Temporary directories are cleaned up
- [ ] Output project is created successfully

## Example Test Config

Create a `test-config.json` for testing:

```json
{
  "meta": {
    "projectName": "test_app",
    "outputDirectory": "test_output",
    "dryRun": false,
    "overwriteIfExists": true
  },
  "flavors": ["dev"],
  "common": {
    "organization": "test",
    "appDisplayName": {
      "dev": "Test App"
    }
  },
  "flutter": {
    "enabled": true,
    "baseArchPath": "https://username:token@bitbucket.org/workspace/flutter-repo.git",
    "baseArchBranch": "main",
    "resourcePath": "res_flutter",
    "android": {
      "baseApplicationId": "com.test.app",
      "flavorSuffix": { "dev": "" }
    },
    "ios": {
      "baseBundleId": "com.test.app",
      "flavorSuffix": { "dev": "" }
    },
    "features": {
      "useFlavors": false,
      "useFirebase": false,
      "useEnvFiles": false,
      "useCustomIcons": false
    }
  }
}
```

Then test with:
```bash
node setup-app.js --config test-config.json --dry-run
```
