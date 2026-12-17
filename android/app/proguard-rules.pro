-keep class by.bteu.unic.model.** { *; }
-keepclassmembers class by.bteu.unic.model.** { *; }
-keepattributes JavascriptInterface
-keepclassmembers class by.bteu.unic.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
