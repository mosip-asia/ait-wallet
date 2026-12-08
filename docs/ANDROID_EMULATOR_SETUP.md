# Android Emulator Setup & Linux Stability Guide

A repeatable runbook for installing, configuring, and stabilizing the **Android Emulator** on developer workstations for **AIT Wallet** (`apps/mobile`).

---

## 1. Version Matrix & Build Modes

Target versions come directly from [`apps/mobile/android/build.gradle`](../apps/mobile/android/build.gradle):

| Component | Project Value / Recommendation | Notes |
| :--- | :--- | :--- |
| **`minSdkVersion`** | `24` (Android 7.0) | Minimum supported OS |
| **`compileSdkVersion` / `targetSdkVersion`** | `36` (Android 16) | Target SDK for APK builds |
| **`buildToolsVersion`** | `36.0.0` | Native builds only |
| **`ndkVersion`** | `27.0.12077973` | Native builds only |
| **JDK / Java Runtime** | OpenJDK 17 (or Studio JBR for CLI tools) | Full JDK 17 for native builds; JRE or Studio JBR (`~/android-studio/jbr`) needed only to run `sdkmanager` / `avdmanager` |
| **Recommended AVD System Image** | **Android 16 (API 36) — `Google APIs x86_64`** (`system-images;android-36;google_apis;x86_64`) | Matches `targetSdkVersion = 36`; lighter and more stable than API 37 + Play Store images *(use `arm64-v8a` on Apple Silicon)* |

### Choose Your Build Mode

- **Dockerized Build Mode *(Recommended on Linux)***: APK compilation and Metro run in Docker (`apps/mobile/scripts/docker-build-apk.sh`). Your host only needs `platform-tools` (`adb`), `emulator`, an AVD system image, and a Java runtime if running `sdkmanager`/`avdmanager` from the CLI — **no host JDK 17, NDK, or Android SDK Platforms required**.
- **Native Host Build Mode**: Required if building directly on the host with `npm run android:mosip`. Needs JDK 17 plus `platforms;android-36`, `build-tools;36.0.0`, and `ndk;27.0.12077973`.

---

## 2. Linux Host Prerequisites (KVM Hardware Acceleration)

On Linux, the emulator requires **KVM**; without it, Android boots in slow software emulation and regularly freezes.

1. Check CPU virtualization support (must be `> 0`) and whether `/dev/kvm` is already available:
   ```bash
   egrep -c '(vmx|svm)' /proc/cpuinfo
   ls -la /dev/kvm && id | grep -w kvm
   ```
   If `/dev/kvm` exists and your user is already in the `kvm` group, KVM is ready — skip to **Section 3**.
2. Otherwise, install QEMU/KVM utilities (Ubuntu/Debian) and check KVM support:
   ```bash
   sudo apt update && sudo apt install -y qemu-system-x86 cpu-checker
   sudo kvm-ok
   ```
3. Grant your user access to `/dev/kvm`:
   ```bash
   sudo usermod -aG kvm "$USER"
   ```
   **Log out and log back in** (or reboot) for the group change to apply, then verify `/dev/kvm` and `id | grep -w kvm`.

*(macOS uses Apple's Hypervisor.framework automatically — skip this section on macOS.)*

---

## 3. Repeatable Android SDK & Emulator Installation

### Option A — CLI-Only Install (No Android Studio Required)

1. Ensure `unzip` and a Java runtime are installed (`sdkmanager` and `avdmanager` require Java):
   ```bash
   sudo apt update && sudo apt install -y openjdk-17-jre-headless unzip
   ```
   *(If Android Studio is already installed, you can reuse its bundled runtime instead: `export JAVA_HOME="$HOME/android-studio/jbr"`.)*
2. Download the **Android Command-line Tools** (`commandlinetools-linux-*_latest.zip`) from the [Android Studio downloads page](https://developer.android.com/studio#command-line-tools-only) and place them under `~/Android/Sdk/cmdline-tools/latest`:
   ```bash
   mkdir -p ~/Android/Sdk/cmdline-tools
   unzip commandlinetools-linux-*_latest.zip -d /tmp/cmdline-unpack
   mv /tmp/cmdline-unpack/cmdline-tools ~/Android/Sdk/cmdline-tools/latest
   ```
3. Accept licenses and install the packages for your build mode:
   ```bash
   export ANDROID_HOME="$HOME/Android/Sdk"
   export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"

   sdkmanager --licenses

   # Minimum packages (sufficient for Dockerized APK builds):
   sdkmanager \
     "platform-tools" \
     "emulator" \
     "system-images;android-36;google_apis;x86_64"

   # Add these only if building natively on the host without Docker:
   sdkmanager \
     "platforms;android-36" \
     "build-tools;36.0.0" \
     "ndk;27.0.12077973"
   ```
   *(On Apple Silicon macOS, replace `x86_64` with `arm64-v8a`.)*

### Option B — Android Studio SDK Manager

If using Android Studio (**Settings → Languages & Frameworks → Android SDK**):

- **SDK Platforms** *(check **Show Package Details**)*:
  - Under **Android 16.0 (API 36)**, check **Google APIs Intel x86_64 Atom System Image** *(and **Android SDK Platform 36** if building natively)*.
- **SDK Tools**:
  - **Android SDK Command-line Tools (latest)** *(needed for `sdkmanager` / `avdmanager`)*
  - **Android Emulator**
  - **Android SDK Platform-Tools**

---

## 4. Shell Environment (`~/.bashrc` / `~/.zshrc`)

Ensure `$ANDROID_HOME/emulator` is in `PATH` alongside `platform-tools` (note that `emulator` lives in its own directory, separate from `adb`):

```bash
export ANDROID_HOME="$HOME/Android/Sdk"
# If system `java` is not installed and Android Studio is present, point JAVA_HOME to its bundled JBR:
export JAVA_HOME="$HOME/android-studio/jbr"
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
```

Reload your shell (`source ~/.bashrc`) and verify:

```bash
which adb emulator sdkmanager avdmanager
adb --version
emulator -version
emulator -accel-check
# Expected on Linux: KVM (version 12) is installed and usable.
```

> [!WARNING]
> If Ubuntu prints `Command 'emulator' not found, but can be installed with: sudo apt install google-android-emulator-installer`, **do not** install the apt package — add `$ANDROID_HOME/emulator` to `PATH` as shown above so you use the Android SDK binary.

---

## 5. Creating & Tuning a Stable AVD

Create a dedicated AVD (or adjust an existing one in Android Studio's **Device Manager**):

```bash
avdmanager create avd \
  -n ait_wallet_api36 \
  -k "system-images;android-36;google_apis;x86_64" \
  -d "pixel_7"
```

Edit `~/.android/avd/ait_wallet_api36.avd/config.ini` so the AVD has enough memory and avoids hanging Quick Boot snapshots:

```ini
hw.ramSize=4096
vm.heapSize=512
hw.cpu.ncore=4
hw.gpu.enabled=yes
hw.gpu.mode=host
fastboot.forceColdBoot=yes
fastboot.forceFastBoot=no
showDeviceFrame=no
```

> [!NOTE]
> Default AVDs often allocate only `hw.ramSize=2048`, which causes heavy memory pressure on modern Android + React Native, and `forceFastBoot=yes` can leave behind multi-GB corrupt `default_boot` snapshots that hang startup or shutdown.

---

## 6. Linux Wayland + NVIDIA Stability Setup (Preventing "Force Quit / Wait")

On GNOME Wayland sessions with NVIDIA GPUs, `EGL_PLATFORM=wayland` and Vulkan in the emulator's Qt renderer frequently deadlock the UI event loop, triggering repeated **"Force Quit / Wait"** dialogs.

1. Disable Vulkan and enable `GLDirectMem` for the emulator in `~/.android/advancedFeatures.ini`:
   ```ini
   Vulkan = off
   GLDirectMem = on
   ```
2. Launch the emulator via XWayland (`QT_QPA_PLATFORM=xcb`) with `EGL_PLATFORM` unset and host OpenGL:
   ```bash
   env -u EGL_PLATFORM QT_QPA_PLATFORM=xcb emulator -avd ait_wallet_api36 -no-snapshot -gpu host
   ```
3. *(Optional)* Add a helper function to `~/.bashrc` for repeatable one-command launches:
   ```bash
   ait-emu() {
     env -u EGL_PLATFORM QT_QPA_PLATFORM=xcb \
       "$ANDROID_HOME/emulator/emulator" -avd "${1:-ait_wallet_api36}" -no-snapshot -gpu host
   }
   ```

---

## 7. Connecting the Emulator to AIT Wallet

Full app and issuer steps live in [`apps/README.md`](../apps/README.md) and [`tools/local-issuer/README.md`](../tools/local-issuer/README.md). Once the emulator has booted (`adb devices` shows `device`):

```bash
# 1. Forward ports for Metro, BFF (Mimoto), and Local Mock Issuer
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8099 tcp:8099
adb reverse tcp:8443 tcp:8443
adb reverse tcp:443 tcp:8443

# 2. One-time per AVD (when testing with tools/local-issuer): trust local dev CA
adb push tools/local-issuer/state/ca.der /sdcard/Download/
# On the emulator: Settings -> Security & privacy -> More security settings
# -> Encryption & credentials -> Install a certificate -> CA certificate
# -> "Install anyway" -> select ca.der

# 3. Install and launch the debug APK (from apps/mobile/)
adb install -r apps/mobile/android/app/build/outputs/apk/residentapp/debug/Inji_universal.apk
adb shell am start -n io.mosip.residentapp/io.mosip.residentapp.MainActivity
```

---

## 8. Troubleshooting & Recovery Checklist

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| **"Force Quit / Wait"** dialog keeps appearing on Linux | Wayland + NVIDIA + Vulkan renderer deadlock, or corrupted Quick Boot snapshot | Apply Section 6 (`Vulkan = off`, `env -u EGL_PLATFORM QT_QPA_PLATFORM=xcb`, `-no-snapshot -gpu host`) and clear broken snapshots:<br>`rm -rf ~/.android/avd/<AVD>.avd/snapshots/default_boot ~/.android/avd/<AVD>.avd/*.lock` |
| `emulator: command not found` | `$ANDROID_HOME/emulator` is not in `PATH` (only `platform-tools` was added) | Add `$ANDROID_HOME/emulator` to `PATH` (Section 4) |
| `ERROR: JAVA_HOME is not set and no 'java' command could be found` | `sdkmanager`/`avdmanager` require Java on the host | Run `export JAVA_HOME="$HOME/android-studio/jbr"` (if Android Studio is installed) or `sudo apt install -y openjdk-17-jre-headless` |
| `KVM permission denied` or slow software boot | User is not in `kvm` group or didn't re-login | Run `sudo usermod -aG kvm "$USER"`, log out and back in, and verify `emulator -accel-check` |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | Existing APK signed with a different debug keystore | Run `adb uninstall io.mosip.residentapp`, then re-run `adb install -r ...` |
| App cannot reach Metro (`8081`), BFF (`8099`), or Local Issuer (`8443`) | `adb reverse` rules reset when emulator restarts | Re-run the four `adb reverse` commands in Section 7 and verify with `adb reverse --list` |

Quick health check before debugging app issues:

```bash
emulator -accel-check
adb devices
adb reverse --list
```
