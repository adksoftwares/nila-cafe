# ProGuard rules for Nila Cafe POS release build

# Preserve all data classes and serializable models for Gson
-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod
-keepclassmembers class * {
    @com.google.gson.annotations.SerializedName <fields>;
}

# Keep all UI and Util models
-keep class com.adksoftwares.nilacafe.ui.** { *; }
-keep class com.adksoftwares.nilacafe.util.** { *; }
-keep class com.google.gson.** { *; }

# Keep Compose runtime
-keep class androidx.compose.** { *; }

# Keep line numbers for crash tracking
-keepattributes SourceFile, LineNumberTable
