plugins {
    id("com.android.library")
}

android {
    namespace = "com.mavdevelopment.mav_ads"
    compileSdk = 36

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        minSdk = 24
        // Applied to every app that depends on mav_ads.
        consumerProguardFiles("consumer-rules.pro")
    }
}

dependencies {
    // play-services-ads asks for WorkManager 2.7.0 / Room 2.2.5 (2021). Their
    // R8 rules predate R8 full mode, so release builds crashed at launch.
    // This raises the version for the whole app; see consumer-rules.pro.
    implementation("androidx.work:work-runtime:2.11.2")
}
