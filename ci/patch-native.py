#!/usr/bin/env python3
"""Apply compatibility and native UI-port preparation fixes before Android compilation."""
from pathlib import Path
import re

ROOT = Path("bevy")
platform_path = ROOT / "app/src/platform.rs"
app_path = ROOT / "app/src/lib.rs"

for path in (platform_path, app_path):
    if not path.is_file():
        raise SystemExit(f"Required source file not found: {path}")

platform = platform_path.read_text(encoding="utf-8")

# Work from the untouched ZIP every CI run; fail closed if its expected structure changed.
if "macro_rules! jcall" not in platform:
    old_import = "    use jni::{objects::{JString, JValue}, JavaVM};\n"
    if old_import not in platform:
        raise SystemExit("Cannot find expected JNI import in platform.rs")

    macros = old_import + """
    macro_rules! jcall {
        ($env:expr, $obj:expr, $name:literal, $sig:literal, $args:expr $(,)?) => {
            $env.call_method(
                $obj,
                jni::jni_str!($name),
                jni::jni_sig!($sig),
                $args,
            )
        };
    }
    macro_rules! jnew {
        ($env:expr, $class:literal, $sig:literal, $args:expr $(,)?) => {
            $env.new_object(
                jni::jni_str!($class),
                jni::jni_sig!($sig),
                $args,
            )
        };
    }
"""
    platform = platform.replace(old_import, macros, 1)

    # Do not rewrite "$env.call_method" inside the macro definitions themselves.
    platform, calls = re.subn(
        r"(?<!\$)\benv\s*\.\s*call_method\s*\(",
        "jcall!(env, ",
        platform,
    )
    platform, news = re.subn(
        r"(?<!\$)\benv\s*\.\s*new_object\s*\(",
        "jnew!(env, ",
        platform,
    )
    if calls < 10 or news < 2:
        raise SystemExit(
            f"Unexpected JNI call layout (call_method={calls}, new_object={news})"
        )

    # jni 0.22's attachment closure returns jni::Result; keep the app's String
    # error inside Ok(...) so it can be flattened after the thread is attached.
    old_start = ".attach_current_thread(|env| -> Result<(u16, String), String> {"
    new_start = (
        ".attach_current_thread(|env| {\n"
        "            let inner = (|| -> Result<(u16, String), String> {"
    )
    if old_start in platform:
        platform = platform.replace(old_start, new_start, 1)
    elif new_start not in platform:
        raise SystemExit("Expected attach_current_thread closure start not found")

    old_end = "            Ok((status, body))\n        })"
    new_end = "            Ok((status, body))\n            })();\n            Ok(inner)\n        })"
    if old_end in platform:
        platform = platform.replace(old_end, new_end, 1)
    elif new_end not in platform:
        raise SystemExit("Expected attach_current_thread closure end not found")

    if ".and_then(|inner| inner);" not in platform:
        raise SystemExit("Expected nested application-result flattening not found")

    # The next() JNI method returns JObject but its signature guarantees String.
    old_cast = "let value = JString::from(value);"
    if old_cast not in platform:
        raise SystemExit("Expected JString conversion was not found")
    # jni 0.22 models JNI boolean values as Rust bool.
    platform = platform.replace("JValue::Bool(1)", "JValue::Bool(true)")
    platform = platform.replace("JValue::Bool(0)", "JValue::Bool(false)")
    platform = platform.replace(
        ".map_err(|error| error.to_string())",
        ".map_err(|error: jni::errors::Error| error.to_string())",
        1,
    )

    platform = platform.replace(
        old_cast,
        "let value = unsafe { JString::from_raw(env, value.into_raw()) };",
        1,
    )

    platform_path.write_text(platform, encoding="utf-8", newline="\n")

# Android's GameActivity is an AppCompatActivity base class, not a launch
# activity. Android requires the app to provide its own concrete subclass.
manifest_path = ROOT / "android/app/src/main/AndroidManifest.xml"
if not manifest_path.is_file():
    raise SystemExit(f"Required Android manifest not found: {manifest_path}")

manifest = manifest_path.read_text(encoding="utf-8")
base_activity = 'android:name="com.google.androidgamesdk.GameActivity"'
launch_activity = 'android:name="by.unic.schedule.MainActivity"'
if base_activity in manifest:
    manifest = manifest.replace(base_activity, launch_activity, 1)
elif launch_activity not in manifest:
    raise SystemExit("Expected GameActivity launch declaration was not found")

if 'android.app.lib_name" android:value="unic_app"' not in manifest:
    raise SystemExit("Android manifest does not declare native library unic_app")

activity_path = ROOT / "android/app/src/main/java/by/unic/schedule/MainActivity.java"
activity_path.parent.mkdir(parents=True, exist_ok=True)
activity_source = """package by.unic.schedule;

import com.google.androidgamesdk.GameActivity;

/**
 * Concrete Android launch activity for the native Bevy application.
 * GameActivity itself must not be used as the launcher activity.
 */
public final class MainActivity extends GameActivity {
    static {
        System.loadLibrary("unic_app");
    }
}
"""
if activity_path.exists():
    existing = activity_path.read_text(encoding="utf-8")
    if "extends GameActivity" not in existing or 'System.loadLibrary("unic_app")' not in existing:
        raise SystemExit("Existing MainActivity.java is not the expected Bevy launcher")
else:
    activity_path.write_text(activity_source, encoding="utf-8", newline="\n")

manifest_path.write_text(manifest, encoding="utf-8", newline="\n")

# GameActivity extends AppCompatActivity. A platform Material theme can trigger
# AppCompat's startup exception, so Theme.Unic must derive from AppCompat.
styles_path = ROOT / "android/app/src/main/res/values/styles.xml"
if not styles_path.is_file():
    raise SystemExit(f"Required Android styles file not found: {styles_path}")

styles = styles_path.read_text(encoding="utf-8")
old_parent = 'style name="Theme.Unic" parent="android:Theme.Material.NoActionBar"'
new_parent = 'style name="Theme.Unic" parent="Theme.AppCompat.NoActionBar"'
if old_parent in styles:
    styles = styles.replace(old_parent, new_parent, 1)
elif new_parent not in styles:
    raise SystemExit("Theme.Unic does not use the expected Android Material/AppCompat parent")
styles_path.write_text(styles, encoding="utf-8", newline="\n")

# GameActivity's Java API exposes AndroidX Core types. Declare Core directly so
# javac can resolve the full AppCompat/GameActivity superclass hierarchy.
app_gradle_dir = ROOT / "android/app"
gradle_candidates = [
    p for p in app_gradle_dir.glob("build.gradle*")
    if p.name in ("build.gradle", "build.gradle.kts")
]
if len(gradle_candidates) != 1:
    raise SystemExit(
        f"Expected one Android app Gradle file in {app_gradle_dir}, "
        f"found: {[str(p) for p in gradle_candidates]}"
    )

app_gradle_path = gradle_candidates[0]
app_gradle = app_gradle_path.read_text(encoding="utf-8")
required_android_dependencies = {
    "androidx.core:core": '    implementation("androidx.core:core:1.9.0")',
    "androidx.appcompat:appcompat": '    implementation("androidx.appcompat:appcompat:1.6.1")',
}
missing_android_dependencies = [
    declaration
    for coordinate, declaration in required_android_dependencies.items()
    if coordinate not in app_gradle
]
if missing_android_dependencies:
    app_gradle += (
        "\n\ndependencies {\n"
        + "\n".join(missing_android_dependencies)
        + "\n}\n"
    )
    app_gradle_path.write_text(app_gradle, encoding="utf-8", newline="\n")

app = app_path.read_text(encoding="utf-8")
old_teacher = (
    "tappable_text(c, f, part, 12.5, ICE, "
    "Action::OpenTeacher { key, label: part.clone() });"
)
new_teacher = (
    "tappable_text(c, f, part.clone(), 12.5, ICE, "
    "Action::OpenTeacher { key, label: part.clone() });"
)
if old_teacher in app:
    app = app.replace(old_teacher, new_teacher, 1)
elif new_teacher not in app:
    raise SystemExit("Expected teacher label ownership fix location was not found")

app = app.replace(
    "resolution: (390., 844.).into(),",
    "resolution: (390_f32, 844_f32).into(),",
    1,
)
app_path.write_text(app, encoding="utf-8", newline="\n")

print("Native source compatibility patches applied:")
print(" - JNI calls use compile-time JNI strings and signatures")
print(" - attachment closure correctly separates JNI and app-level errors")
print(" - Java String reference is cast to JString")
print(" - teacher label ownership and float types corrected")
print(" - Android launcher now uses a concrete GameActivity subclass")
print(" - Android theme now derives from AppCompat")

# Replay the checked-in native Rust/Bevy port after platform compatibility fixes.
import runpy
runpy.run_path("ci/port-miniapp-native.py", run_name="__main__")

# Match the Mini App's navigation label in the native Bevy tab bar.
native_app_path = Path("bevy/app/src/lib.rs")
native_app = native_app_path.read_text(encoding="utf-8")
old_schedule_tab = '(Tab::Schedule, "▦", "Пары"),'
new_schedule_tab = '(Tab::Schedule, "▦", "Расписание"),'
if old_schedule_tab in native_app:
    native_app = native_app.replace(old_schedule_tab, new_schedule_tab, 1)
elif new_schedule_tab not in native_app:
    raise SystemExit("Native schedule tab label was not found")
native_app_path.write_text(native_app, encoding="utf-8", newline="\n")

# Bevy ChildBuilder closures must return unit: terminate the progress-bar spawn.
progress_bar_spawn = (
    '.with_children(|c| c.spawn((Node { width: Val::Percent(if duration == 0 { 0. } else { elapsed as f32 * 100. / duration as f32 }), height: Val::Px(4.), ..default() }, BackgroundColor(GREEN), BorderRadius::all(Val::Px(4.)))));'
)
progress_bar_spawn_fixed = (
    '.with_children(|c| { c.spawn((Node { width: Val::Percent(if duration == 0 { 0. } else { elapsed as f32 * 100. / duration as f32 }), height: Val::Px(4.), ..default() }, BackgroundColor(GREEN), BorderRadius::all(Val::Px(4.)))); });'
)
if progress_bar_spawn in native_app:
    native_app = native_app.replace(progress_bar_spawn, progress_bar_spawn_fixed, 1)
elif progress_bar_spawn_fixed not in native_app:
    raise SystemExit("Native calls timeline progress-bar closure was not found")
native_app_path.write_text(native_app, encoding="utf-8", newline="\n")

# Apply visual redesign last so no earlier source rewrite can overwrite it.
# UI polish helper is pinned separately in ci/native-visual-polish.py.
# Keep clear-search tap target separate from the clear action.
# BorderColor is a tuple component in Bevy 0.15.
runpy.run_path("ci/native-visual-polish.py", run_name="__main__")
