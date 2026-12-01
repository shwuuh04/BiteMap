// This file is the ScanFoodTruckScreen. it uses the user's camera to scan for QR codes which translate into a code assigned to each truck on Firestore. Then it accesses Firestore to verify the truck ID, and checks the user's current location against the truck's saved location

import { useState, useEffect } from "react";
import { Alert, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useIsFocused, useTheme } from "@react-navigation/native";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebaseConfig.js";
import { COLORS, ScanFoodTruckStyles as styles } from "./styles.js";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";

// function for screen!! gets navigation prop from MapScreen
export default function ScanFoodTruckScreen({ navigation }) {
  // which truck the user scanned/is trying to scan?
  const [truckId, setTruckId] = useState("");
  // does the app have camera permission?
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  // is the screen currently focused?
  const isFocused = useIsFocused();
  // app light/dark theme
  const { dark } = useTheme();

  // Request camera permission when screen loads
  useEffect(() => {
    // console.log("🎥 Camera Permission State:", {
    //   exists: !!cameraPermission,
    //   granted: cameraPermission?.granted,
    //   status: cameraPermission?.status,
    //   expires: cameraPermission?.expires,
    // });
    if (cameraPermission && !cameraPermission.granted) {
      // console.log("📱 Auto-requesting camera permission...");
      requestCameraPermission();
    }
  }, [cameraPermission, requestCameraPermission]);

  // function to request camera permission on demand
  async function requestCameraAccess() {
    try {
      // console.log("📱 User tapped 'Allow Camera' button");
      const result = await requestCameraPermission();
      // console.log("📱 Permission request result:", {
      //   granted: result?.granted,
      //   status: result?.status,
      //   expires: result?.expires,
      // });
      
      if (!result?.granted) {
        // In Expo Go, this dialog won't appear; a development build is required
        Alert.alert(
          "Camera permission denied",
          "If using Expo Go, permission dialogs don't appear. Try a development build (npx expo run:ios) or grant permission in Settings > Privacy > Camera.",
        );
      }
    } catch (error) {
      console.error("❌ Camera permission request failed:", error);
      Alert.alert(
        "Camera unavailable",
        "Camera access couldn't be requested. Please try again.",
      );
    }
  }

  // check the entered truckID against the list of trucks, get the match (if valid truckID)
  async function verifyTruckId() {
    const normalizedTruckId = truckId.trim();
    if (!normalizedTruckId) {
      Alert.alert("Enter a truck ID", "Type or scan a truck ID to continue.");
      return;
    }

    try {
      const result = await getDocs(
        query(
          collection(db, "foodTrucks"),
          where("truckID", "==", normalizedTruckId),
        )
      );
      if (result.empty) {
        Alert.alert("Truck not found", "No food truck has that ID.");
        return;
      }

      const truckData = result.docs[0].data();
      const truck = { ...truckData, id: result.docs[0].id };
      const truckName = truckData.name;
      const oldLocation = truckData.mapLocation;
      if (typeof truckName !== "string" || !truckName.trim()) {
        Alert.alert(
          "Truck name unavailable",
          "The matching food truck has no valid name.",
        );
        return;
      }
      if (
        !Number.isFinite(oldLocation?.latitude) ||
        !Number.isFinite(oldLocation?.longitude)
      ) {
        Alert.alert(
          "Location unavailable",
          "The matching food truck has no valid saved location.",
        );
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Location unavailable",
          "Allow location access to verify this food truck's location.",
        );
        return;
      }

      // get user's current location, falling back to last known location if necessary
      let position;
      try {
        position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      } catch (error) {
        console.warn("Current location unavailable; trying last known location.", error);
        position = await Location.getLastKnownPositionAsync();
      }

      if (!position?.coords) {
        Alert.alert(
          "Location unavailable",
          "Your current location couldn't be determined. Please try again.",
        );
        return;
      }

      // storing the user's location in newLocation, which will be passed to ConfirmFoodTruck screen to be used to update the truck location
      const newLocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };

      // navigate to ConfirmFoodTruck screen with the loaded truck object and location params
      navigation.navigate("ConfirmFoodTruck", {
        truck,
        newLocation: newLocation,
      });
    } catch (error) {
      console.error("Truck ID verification failed:", error);
      Alert.alert(
        "Verification failed",
        "The truck ID couldn't be verified. Please try again.",
      );
    }
  }

  // app view!
  return (
    <View style={[
      styles.container,
      dark ? styles.containerDark : styles.containerLight,
    ]}>
      {/* Text header and info */}
      <Text style={[
        styles.title,
        dark ? styles.titleDark : styles.titleLight,
      ]}>
        Verify Food Truck Location
      </Text>
      {/* image entry */}
      <Text style={[
        styles.label,
        dark ? styles.labelDark : styles.labelLight,
      ]}>
        Scan QR Code
      </Text>
      <Text style={[
        styles.subLabel,
        dark ? styles.subLabelDark : styles.subLabelLight,
      ]}>
        Can&apos;t find the QR code? Ask the vendor for help!
      </Text>
        {/* camera view box 
        if camera perms not given, there's a button that will ask for permission */}
        <View style={styles.cameraContainer}>
          {cameraPermission?.granted && isFocused ? (
            <CameraView
              style={styles.cameraPreview}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                setTruckId(data);
              }}
            />
          ) : (
            <View style={[
              styles.cameraPermission,
              dark
                ? styles.cameraPermissionDark
                : styles.cameraPermissionLight,
            ]}>
              <Text style={[
                styles.cameraMessage,
                dark
                  ? styles.cameraMessageDark
                  : styles.cameraMessageLight,
              ]}>
                {!cameraPermission
                  ? "Checking camera permission..."
                  : cameraPermission.granted
                    ? "Camera preview paused."
                    : "Allow camera access to show the preview."}
              </Text>
              {cameraPermission && !cameraPermission.granted && (
                <TouchableOpacity
                  style={styles.button}
                  onPress={requestCameraAccess}
                >
                  <Text style={styles.buttonText}>Allow Camera</Text>
                </TouchableOpacity>
              )}
            </View>
        )}
      </View>

      {/* manual truckID entry if you dont want to give camera permission */}
      <Text style={[
        styles.label,
        dark ? styles.labelDark : styles.labelLight,
      ]}>
        Manually Enter truck ID
      </Text>
      <TextInput
        style={[
          styles.input,
          dark ? styles.inputDark : styles.inputLight,
        ]}
        value={truckId}
        onChangeText={setTruckId}
        placeholder="eg. 1234567ab"
        placeholderTextColor={dark ? COLORS.darkText : COLORS.lightText}
        autoCapitalize="none"
      />
      <TouchableOpacity style={styles.button} onPress={verifyTruckId}>
        <Text style={styles.buttonText}>Verify Truck ID</Text>
      </TouchableOpacity>
    </View>
  );
}
