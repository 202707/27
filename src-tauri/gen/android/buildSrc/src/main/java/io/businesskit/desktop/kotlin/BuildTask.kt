import java.io.File
import org.apache.tools.ant.taskdefs.condition.Os
import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.logging.LogLevel
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.TaskAction

open class BuildTask : DefaultTask() {
    @Input
    var rootDirRel: String? = null
    @Input
    var target: String? = null
    @Input
    var release: Boolean? = null

    private fun findCargoDir(): String {
        val userHome = System.getProperty("user.home")
        val cargoCandidates = listOf(
            File(userHome, ".cargo/bin"),
            File("/opt/homebrew/bin"),
            File("/usr/local/bin"),
            File("/usr/bin")
        )
        for (candidate in cargoCandidates) {
            val cargoExe = if (Os.isFamily(Os.FAMILY_WINDOWS)) File(candidate, "cargo.exe") else File(candidate, "cargo")
            if (cargoExe.exists() && cargoExe.canExecute()) {
                return candidate.absolutePath
            }
        }
        return File(userHome, ".cargo/bin").absolutePath
    }

    private fun findNodeExecutable(): String {
        val userHome = System.getProperty("user.home")
        val nodeCandidates = if (Os.isFamily(Os.FAMILY_WINDOWS)) {
            listOf(
                File("node.exe"),
                File("node.cmd")
            )
        } else {
            listOf(
                File("/opt/homebrew/bin/node"),
                File("/usr/local/bin/node"),
                File("/usr/bin/node"),
                File(userHome, ".nvm/versions/node"),
                File("node")
            )
        }
        for (candidate in nodeCandidates) {
            if (candidate.isAbsolute && candidate.exists() && candidate.canExecute()) {
                return candidate.absolutePath
            }
        }
        return "node"
    }

    private fun findTauriCliJs(workingDir: File): File? {
        var current: File? = workingDir
        while (current != null) {
            val candidate = File(current, "node_modules/@tauri-apps/cli/tauri.js")
            if (candidate.exists()) {
                return candidate
            }
            current = current.parentFile
        }
        return null
    }

    @TaskAction
    fun assemble() {
        val rootDirRel = rootDirRel ?: throw GradleException("rootDirRel cannot be null")
        val target = target ?: throw GradleException("target cannot be null")
        val release = release ?: throw GradleException("release cannot be null")

        val workingDir = File(project.projectDir, rootDirRel)
        val tauriJs = findTauriCliJs(workingDir) ?: findTauriCliJs(project.rootDir)
        val cargoDir = findCargoDir()
        val currentPath = System.getenv("PATH") ?: ""
        val sep = File.pathSeparator
        val updatedPath = if (currentPath.contains(cargoDir)) currentPath else "$cargoDir$sep$currentPath"

        if (tauriJs != null && tauriJs.exists()) {
            val nodeExec = findNodeExecutable()
            val argsList = mutableListOf(tauriJs.absolutePath, "android", "android-studio-script")
            if (project.logger.isEnabled(LogLevel.DEBUG)) {
                argsList.add("-vv")
            } else if (project.logger.isEnabled(LogLevel.INFO)) {
                argsList.add("-v")
            }
            if (release) {
                argsList.add("--release")
            }
            argsList.addAll(listOf("--target", target))

            project.exec {
                workingDir(workingDir)
                executable(nodeExec)
                environment("PATH", updatedPath)
                args(argsList)
            }.assertNormalExitValue()
        } else {
            val cargoExe = if (Os.isFamily(Os.FAMILY_WINDOWS)) "$cargoDir/cargo.exe" else "$cargoDir/cargo"
            val argsList = mutableListOf("tauri", "android", "android-studio-script")
            if (project.logger.isEnabled(LogLevel.DEBUG)) {
                argsList.add("-vv")
            } else if (project.logger.isEnabled(LogLevel.INFO)) {
                argsList.add("-v")
            }
            if (release) {
                argsList.add("--release")
            }
            argsList.addAll(listOf("--target", target))

            project.exec {
                workingDir(workingDir)
                executable(cargoExe)
                environment("PATH", updatedPath)
                args(argsList)
            }.assertNormalExitValue()
        }
    }
}