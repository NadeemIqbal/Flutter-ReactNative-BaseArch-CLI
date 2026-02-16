/**
 * Git clone utility
 * Handles cloning repositories from Bitbucket or other git sources
 */

const path = require('path');
const { execSync } = require('child_process');
const { getFSWrapper } = require('./fs-wrapper');
const { getLogger } = require('./logger');
const os = require('os');

/**
 * Check if a path is a git repository URL
 */
function isGitUrl(pathOrUrl) {
    if (!pathOrUrl || typeof pathOrUrl !== 'string') {
        return false;
    }

    // Check for common git URL patterns
    return pathOrUrl.startsWith('http://') ||
        pathOrUrl.startsWith('https://') ||
        pathOrUrl.startsWith('git@') ||
        pathOrUrl.startsWith('git://') ||
        pathOrUrl.startsWith('ssh://') ||
        pathOrUrl.includes('bitbucket.org') ||
        pathOrUrl.includes('github.com') ||
        pathOrUrl.includes('gitlab.com');
}

/**
 * Prepare repository URL with authentication if needed
 * @param {string} repoUrl - Original repository URL
 * @param {string} username - Optional username for HTTPS
 * @param {string} password - Optional password/token for HTTPS
 * @returns {string} URL with authentication embedded if needed
 */
function prepareAuthenticatedUrl(repoUrl, username = null, password = null) {
    // If credentials are provided and URL is HTTPS, embed them
    if (repoUrl.startsWith('https://') && username && password) {
        // Check if credentials are already in URL
        if (repoUrl.includes('@')) {
            // Credentials already present, use as-is
            return repoUrl;
        }

        // Insert credentials into URL: https://user:pass@host/path
        const urlParts = repoUrl.replace('https://', '').split('/');
        const host = urlParts[0];
        const path = urlParts.slice(1).join('/');
        return `https://${username}:${password}@${host}/${path}`;
    }

    // For SSH URLs, git will use SSH keys automatically if configured
    // For HTTPS without embedded credentials, git will use credential helper or prompt
    return repoUrl;
}

/**
 * Clone a git repository to a temporary directory
 * @param {string} repoUrl - Git repository URL
 * @param {string} branch - Optional branch/tag to checkout
 * @param {boolean} dryRun - Whether this is a dry run
 * @param {string} username - Optional username for HTTPS authentication
 * @param {string} password - Optional password/token for HTTPS authentication
 * @param {string} targetFolderName - Optional target folder name (defaults to repo name)
 * @returns {string} Path to the cloned directory
 */
function cloneRepository(repoUrl, branch = null, dryRun = false, username = null, password = null, targetFolderName = null) {
    const logger = getLogger(dryRun);
    const fs = getFSWrapper(dryRun);

    if (dryRun) {
        logger.info(`[DRY RUN] Would clone ${repoUrl}${branch ? ` (branch: ${branch})` : ''}`);
        // Return a mock path for dry run
        return path.join(os.tmpdir(), 'dry-run-clone');
    }

    logger.subsection('Cloning Repository from Bitbucket');

    // Check for credentials in environment variables if not provided
    const finalUsername = username || process.env.GIT_USERNAME || process.env.BITBUCKET_USERNAME;
    const finalPassword = password || process.env.GIT_PASSWORD || process.env.GIT_TOKEN || process.env.BITBUCKET_APP_PASSWORD;

    // Prepare authenticated URL if needed
    const authenticatedUrl = prepareAuthenticatedUrl(repoUrl, finalUsername, finalPassword);

    // Mask password in logs
    const logUrl = authenticatedUrl.includes('@')
        ? authenticatedUrl.replace(/:\/\/[^:]+:[^@]+@/, '://***:***@')
        : repoUrl;

    logger.info(`Repository: ${logUrl}`);
    if (branch) {
        logger.info(`Branch/Tag: ${branch}`);
    }

    // Check if using SSH and provide helpful message
    if (repoUrl.startsWith('git@') || repoUrl.startsWith('ssh://')) {
        logger.info('Using SSH authentication (SSH keys must be configured)');
    } else if (repoUrl.startsWith('https://')) {
        // Check if credentials are embedded in URL
        const hasEmbeddedCredentials = repoUrl.match(/https:\/\/[^:]+:[^@]+@/);
        if (hasEmbeddedCredentials) {
            logger.info('Using embedded credentials from URL');
        } else if (!finalUsername && !finalPassword) {
            logger.warn('HTTPS URL detected without credentials. Git will use credential helper or prompt.');
            logger.info('Tip: Set GIT_USERNAME and GIT_PASSWORD environment variables, or embed credentials in URL');
        }
    }

    // Create a unique temporary directory as parent
    const tempParentDir = path.join(os.tmpdir(), `base_arch_clone_${Date.now()}_${Math.random().toString(36).substring(7)}`);
    fs.mkdir(tempParentDir);

    // Determine target folder name
    // If targetFolderName is provided, use it; otherwise git will use repo name
    const tempDir = targetFolderName
        ? path.join(tempParentDir, targetFolderName)
        : path.join(tempParentDir, 'repo'); // Temporary name, git will create actual folder

    try {
        // Build git clone command
        let cloneCmd = `git clone --depth 1 --quiet`;

        if (branch) {
            // Escape branch name to handle special characters
            const escapedBranch = branch.replace(/"/g, '\\"');
            cloneCmd += ` --branch "${escapedBranch}"`;
        }

        // If targetFolderName is specified, clone to that folder
        // Otherwise, let git use the default repo name
        if (targetFolderName) {
            cloneCmd += ` "${authenticatedUrl}" "${tempDir}"`;
        } else {
            // Clone to parent dir, git will create repo-named folder
            cloneCmd += ` "${authenticatedUrl}" "${tempParentDir}"`;
            // After clone, we need to find the actual folder name git created
        }

        logger.info('Cloning repository...');

        // Set environment variables for git (some systems need this)
        const env = { ...process.env };
        if (finalUsername && !authenticatedUrl.includes('@')) {
            env.GIT_ASKPASS = 'echo';
            env.GIT_USERNAME = finalUsername;
            if (finalPassword) {
                env.GIT_PASSWORD = finalPassword;
            }
        }

        execSync(cloneCmd, {
            stdio: 'inherit',
            env: env
        });

        // If targetFolderName was specified, tempDir is the final path
        // Otherwise, git created a folder with the repo name, find it
        let finalClonePath = tempDir;
        if (!targetFolderName) {
            // Find the folder git created (it will be the repo name)
            const entries = fs.listDir(tempParentDir, { dirsOnly: true });
            if (entries.length === 0) {
                throw new Error('Git clone completed but no directory was created');
            }
            // Git creates a single folder with the repo name
            finalClonePath = entries[0].path;
        }

        logger.success('Repository cloned successfully');
        return finalClonePath;
    } catch (error) {
        // Clean up on error
        if (fs.exists(tempParentDir)) {
            try {
                fs.delete(tempParentDir);
            } catch (cleanupError) {
                logger.warn(`Failed to cleanup temp directory: ${cleanupError.message}`);
            }
        }

        // Provide helpful error message for authentication failures
        let errorMessage = `Failed to clone repository ${logUrl}: ${error.message}`;
        if (error.message.includes('Authentication failed') ||
            error.message.includes('Permission denied') ||
            error.message.includes('fatal: could not read Username')) {
            errorMessage += '\n\nAuthentication failed. For private repositories:';
            errorMessage += '\n  - SSH: Ensure SSH keys are configured and added to your git provider';
            errorMessage += '\n  - HTTPS: Set GIT_USERNAME and GIT_PASSWORD environment variables';
            errorMessage += '\n  - HTTPS: Or embed credentials in URL: https://username:token@host/path';
            errorMessage += '\n  - Bitbucket: Use App Password (not account password)';
        }

        throw new Error(errorMessage);
    }
}

/**
 * Clean up a cloned repository directory
 * @param {string} clonePath - Path to the cloned directory
 * @param {boolean} dryRun - Whether this is a dry run
 */
function cleanupClone(clonePath, dryRun = false) {
    const logger = getLogger(dryRun);
    const fs = getFSWrapper(dryRun);

    if (!clonePath || !fs.exists(clonePath)) {
        return;
    }

    // Only clean up if it's in the temp directory (safety check)
    if (!clonePath.startsWith(os.tmpdir())) {
        logger.warn(`Skipping cleanup of non-temp directory: ${clonePath}`);
        return;
    }

    if (dryRun) {
        logger.info(`[DRY RUN] Would clean up cloned directory: ${clonePath}`);
        return;
    }

    try {
        logger.info(`Cleaning up cloned directory: ${clonePath}`);
        fs.delete(clonePath);
        logger.success('Cleanup completed');
    } catch (error) {
        logger.warn(`Failed to cleanup cloned directory: ${error.message}`);
    }
}

module.exports = {
    isGitUrl,
    cloneRepository,
    cleanupClone
};
