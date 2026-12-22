# WorkManager (pulled in by the Google Mobile Ads SDK) starts before any app
# code and creates WorkDatabase_Impl by reflection. R8 full mode removes that
# "unused" constructor unless told otherwise, and the app then dies at launch:
#   Unable to get provider androidx.startup.InitializationProvider ...
#   NoSuchMethodException: androidx.work.impl.WorkDatabase_Impl.<init> []
-keep class * extends androidx.room.RoomDatabase { void <init>(); }
