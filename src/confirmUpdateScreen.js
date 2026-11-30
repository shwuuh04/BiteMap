// This file is the ConfirmUpdateScreen. This shows the user an overview of the new location for a food truck and allows them to confirm the update, which then returns the user to the MapScreen (using navigation.pop).

import { useState } from "react";
import { Alert, Text, TouchableOpacity, View } from "react-native";
import { useTheme } from "@react-navigation/native";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "./firebaseConfig.js";
import { ScanFoodTruckStyles as styles } from "./styles.js";
import NewLocationMap from "./components/newLocationMap.js";

export default function ConfirmUpdateScreen({ route, navigation }) {
  const [isUpdating, setIsUpdating] = useState(false);
  const { dark } = useTheme();
  const truck = route?.params?.truck;
  const newLocation = route?.params?.newLocation;

  // format location into a readable string with N/E/S/W and degree symbols.
  function formatLocation(location) {
    const latitude = location?.latitude ?? location?._lat;
    const longitude = location?.longitude ?? location?._long;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return "Unavailable";
    }
    const latitudeHemisphere = latitude >= 0 ? "N" : "S";
    const longitudeHemisphere = longitude >= 0 ? "E" : "W";
    return `${Math.abs(latitude).toFixed(6)}\u00B0 ${latitudeHemisphere}, ${Math.abs(longitude).toFixed(6)}\u00B0 ${longitudeHemisphere}`;
  }

  // This function confirms the new location update. It does the following:
  // -sets the updating state to true
  // -updates the food truck's location in Firestore to newLocation (passed from prev. screen, which is actually just storing the user's location)
  // -shows an alert indicating success or failure
  // -returns the user to the MapScreen by popping the navigation stack
  async function confirmLocationUpdate() {
    setIsUpdating(true);
    try {
      await updateDoc(doc(db, "foodTrucks", truck.id), {
        mapLocation: newLocation,
      });
      Alert.alert("Location updated", "The food truck location was updated.");
      // Pop twice to go back through ConfirmFoodTruck and ScanFoodTruck screens
      navigation.pop(2);
    } catch (error) {
      console.error("Failed to update food truck location:", error);
      Alert.alert(
        "Update failed",
        "The food truck location couldn't be updated. Please try again.",
      );
    } finally {
      setIsUpdating(false);
    }
  }

  // app view
  return (
    <View style={[styles.container, dark ? styles.containerDark : styles.containerLight,]}>
      <Text style={[
        styles.title,
        dark ? styles.titleDark : styles.titleLight,
      ]}>
        Update this Vendor?
      </Text>
      
      {/* truck details */}
      <Text style={[
        styles.label,
        dark ? styles.labelDark : styles.labelLight,
      ]}>
        Name: {truck?.name ?? "Unavailable"}
      </Text>
      <Text style={[
        styles.label,
        dark ? styles.labelDark : styles.labelLight,
      ]}>
        Truck ID: {truck?.truckID ?? "Unavailable"}
      </Text>
      <Text style={[
        styles.label,
        dark ? styles.labelDark : styles.labelLight,
      ]}>
        New Location: {formatLocation(newLocation)}
      </Text>

      {/* display a map and pin of new location, not interactable */}
      <NewLocationMap
        userLocation={newLocation}
      />

      {/* confirm button, return to map */}
      <TouchableOpacity
        style={styles.button}
        onPress={confirmLocationUpdate}
        disabled={isUpdating}
      >
        <Text style={styles.buttonText}>
          {isUpdating ? "Updating..." : "Confirm and Update"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
