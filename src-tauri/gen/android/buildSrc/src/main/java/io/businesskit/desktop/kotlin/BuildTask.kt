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

    private fun findCargoExecutable(): File {
        val userHome = System.getProperty("user.home")
        val cargoCandidates = if (Os.isFamily(Os.FAMILY_WINDOWS)) {
            listOf(
                File(userHome, ".cargo/bin/cargo.exe"),
                File("cargo.exe"),
                File("cargo.cmd"),
                File("cargo.bat")
            )
        } else {
            listOf(
                File(userHome, ".cargo/bin/cargo"),
                File("/opt/homebrew/bin/cargo"),
                File("/usr/local/bin/cargo"),
                File("/usr/bin/cargo")
            )
        }

        for (candidate in cargoCandidates) {
            if (candidate.isAbsolute && candidate.exists() && candidate.canExecute()) {
                return candidate
            }
        }
        return File("cargo")
    }

    @TaskAction
    fun assemble() {
        val cargoFile = findCargoExecutable()
        val executable = cargoFile.absolutePath
        try {
            runTauriCli(executable, cargoFile.parent)
        } catch (e: Exception) {
            if (Os.isFamily(Os.FAMILY_WINDOWS)) {
                // Try different Windows-specific extensions
                val fallbacks = listOf(
                    "$executable.exe",
                    "$executable.cmd",
                    "$executable.bat",
                )
                
                var lastException: Exception = e
                for (fallback in fallbacks) {
                    try {
                        runTauriCli(fallback, cargoFile.parent)
                        return
                    } catch (fallbackException: Exception) {
                        lastException = fallbackException
                    }
                }
                throw lastException
            } else {
                throw e
            }
        }
    }

    fun runTauriCli(executable: String, cargoDir: String?) {
        val rootDirRel = rootDirRel ?: throw GradleException("rootDirRel cannot be null")
        val target = target ?: throw GradleException("target cannot be null")
        val release = release ?: throw GradleException("release cannot be null")
        val args = listOf("tauri", "android", "android-studio-script")

        val currentPath = System.getenv("PATH") ?: ""
        val extraDir = cargoDir ?: File(System.getProperty("user.home"), ".cargo/bin").absolutePath
        val sep = File.pathSeparator
        val updatedPath = if (currentPath.contains(extraDir)) currentPath else "$extraDir$sep$currentPath"

        project.exec {
            workingDir(File(project.projectDir, rootDirRel))
            executable(executable)
            environment("PATH", updatedPath)
            args(args)
            if (project.logger.isEnabled(LogLevel.DEBUG)) {
                args("-vv")
            } else if (project.logger.isEnabled(LogLevel.INFO)) {
                args("-v")
            }
            if (release) {
                args("--release")
            }
            args(listOf("--target", target))
        }.assertNormalExitValue()
    }
}