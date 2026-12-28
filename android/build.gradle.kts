plugins {
    id("com.android.application") version "9.2.1"
}

layout.buildDirectory.set(file("build/gradle-out"))

android {
    namespace = "brisa.controle"
    compileSdk = 37
    buildFeatures { buildConfig = true }

    defaultConfig {
        applicationId = "brisa.controle"
        minSdk = 28
        targetSdk = 34
        versionCode = 10
        versionName = "0.10"
    }

    sourceSets.getByName("main") {
        manifest.srcFile("AndroidManifest.xml")
        java.setSrcDirs(listOf("src"))
        res.setSrcDirs(listOf("res"))
        assets.setSrcDirs(listOf("assets"))
    }

    signingConfigs {
        create("localDebug") {
            storeFile = file("build/debug.jks")
            storePassword = "android"
            keyAlias = "debug"
            keyPassword = "android"
            enableV1Signing = true
            enableV2Signing = true
            enableV3Signing = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("localDebug")
        }
        debug {
            signingConfig = signingConfigs.getByName("localDebug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
}

dependencies {
    implementation("com.google.android.gms:play-services-ads:23.6.0")
    implementation("com.google.protobuf:protobuf-javalite:4.32.1")
    implementation("org.java-websocket:Java-WebSocket:1.6.0")
    implementation("org.slf4j:slf4j-api:2.0.17")
}
