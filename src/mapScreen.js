// This file is the MapScreen. It displays the OpenStreetMap, displays pins with Leaflet, and shows food truck locations in real-time. There is a BottomSheet component for showing additional truck details and reviews.

import { collection, onSnapshot } from "firebase/firestore";
import { useState, useEffect, useRef } from "react";
import {
  Alert,
  TouchableOpacity,
  View,
} from "react-native";
import * as Location from "expo-location";
import { db } from "./firebaseConfig.js";
//import { Map, Camera, Marker } from "@maplibre/maplibre-react-native";
import FoodTruckMap from "./components/FoodTruckMap.js";
import BottomSheet from "./components/BottomSheet.js";
import ScanIcon from "../assets/scanIcon.svg";
import { mapStyles as styles } from "./styles.js";

// Code from https://draftbit.com/answers/get-the-users-location-in-expo/ with changes made cuz idk what Promise.Race is
// Function to ask for the user's position and then get location data
export async function getUserLocation() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") return null;

  try {
    return await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
  } catch {
    return await Location.getLastKnownPositionAsync();
  }
}

// Function for screen !!
export default function MapScreen({ navigation, route }) {
  const searchQuery =
    typeof route?.params?.searchQuery === "string"
      ? route.params.searchQuery.trim()
      : "";
  const searchVersion = route?.params?.searchVersion ?? 0;
  const [foodTrucks, setFoodTrucks] = useState([]);
  const [foodTrucksStatus, setFoodTrucksStatus] = useState("loading");
  const [selectedTruck, setSelectedTruck] = useState(null);
  // getting the user's location. src: https://draftbit.com/answers/get-the-users-location-in-expo/
  const [location, setLocation] = useState(null);
  const mapRef = useRef(null);
  const pendingFocusTruck = useRef(null);
  let matches = [];
  if (foodTrucksStatus === "loaded" && searchQuery) {
    const normalizedQuery = searchQuery.toLowerCase();
    matches = foodTrucks.filter(
      (truck) =>
        truck.name.toLowerCase().includes(normalizedQuery) ||
        truck.type.toLowerCase().includes(normalizedQuery),
    );
  }
  const searchResults = matches.map(({ latitude, longitude }) => [
    latitude,
    longitude,
  ]);
  // Select the first match once per search while rendering, avoiding a state update inside an effect.
  const [handledSearchVersion, setHandledSearchVersion] = useState(0);
  if (matches.length > 0 && handledSearchVersion !== searchVersion) {
    setHandledSearchVersion(searchVersion);
    setSelectedTruck(matches[0]);
  }
  useEffect(() => {
    getUserLocation().then(setLocation);
  }, []);

  // getting truck data from Firestore
  useEffect(() => {
    // subscribing to Firestore onSnapshot:
    // this listens for ANY changes made to firestore. this way, when a user updates the truck location, it will be updated in real-time for all active users so nobody sees outdated data
    // scr: https://firebase.google.com/docs/firestore/query-data/listen
    const unsubscribe = onSnapshot(
      collection(db, "foodTrucks"),
      (snapshot) => {
        const trucks = snapshot.docs.flatMap((truckDoc) => {
          const data = truckDoc.data();
          const mapLocation = data.mapLocation;
          const validTruck =
            typeof data.name === "string" &&
            typeof data.cuisineType === "string" &&
            typeof data.description === "string" &&
            Number.isFinite(mapLocation?.latitude) &&
            Number.isFinite(mapLocation?.longitude);

          if (!validTruck) {
            console.warn(
              `Skipping food truck with invalid data: ${truckDoc.id}`,
            );
            return [];
          }

          return [
            {
              id: truckDoc.id,
              name: data.name,
              type: data.cuisineType,
              cuisineType: data.cuisineType,
              description: data.description,
              latitude: mapLocation.latitude,
              longitude: mapLocation.longitude,

              // Images saved in Firestore
              truckPhoto: data.truckPhoto,
              menuPhoto: data.menuPhoto,
            },
          ];
        });

        setFoodTrucks(trucks);
        setFoodTrucksStatus("loaded");
      },
      (error) => {
        console.error("Failed to listen for food truck updates.", error);
        setFoodTrucksStatus("failed");
        Alert.alert(
          "Food trucks unavailable",
          "Food truck locations couldn't be loaded.",
        );
      },
    );

    return unsubscribe;
  }, []);

  // Show an alert when the search does not match a truck.
  useEffect(() => {
    if (
      foodTrucksStatus === "loaded" &&
      searchQuery &&
      searchResults.length === 0
    ) {
      Alert.alert(
        "No matching food truck",
        `No food truck matched "${searchQuery}".`,
      );
    }
  }, [foodTrucksStatus, searchQuery, searchResults.length, searchVersion]);

  // A successful search opens the sheet on the first match and centers on it.
  // The map reloads on each search, so the recenter waits until it is ready.
  useEffect(() => {
    if (handledSearchVersion === 0 || !selectedTruck) return;

    if (mapRef.current?.isReady()) {
      mapRef.current.recenter(selectedTruck.latitude, selectedTruck.longitude, true);
    } else {
      pendingFocusTruck.current = selectedTruck;
    }
    // Only re-run for a new search, not when the selection changes otherwise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handledSearchVersion]);

  function handleMapReady() {
    const truck = pendingFocusTruck.current;
    if (truck) {
      pendingFocusTruck.current = null;
      mapRef.current?.recenter(truck.latitude, truck.longitude, true);
    }
  }

  // Function to recenter the map on the user's location, created by CoPilot.
  function recenterMap() {
    if (!location?.coords) {
      Alert.alert(
        "Location unavailable",
        "Allow location access to recenter the map.",
      );
      return;
    }

    mapRef.current?.recenter(
      location.coords.latitude,
      location.coords.longitude,
    );
  }

  // Function to select a truck and recenter the map on that truck pin
  function recenterOnTruck(truck) {
    setSelectedTruck(truck);

    mapRef.current?.recenter(truck.latitude, truck.longitude, true);
  }

  // Actual view
  return (
    <View style={styles.container}>
      {/* The map, passing the list of truck data (which the map uses to display pins) and the userLocation (which the map uses to center itself on startup) to FoodTruckMap.js, which houses the actual map component*/}
      <FoodTruckMap
        ref={mapRef}
        foodTrucks={foodTrucks} // passing the list of trucks
        userLocation={location?.coords ?? null} // passing the user's location. if user didn't allow perms (earlier in code) then it is null, and the app will default to Vancouver DT
        searchResults={searchResults}
        searchVersion={searchVersion}
        onTruckTap={recenterOnTruck}
        onMapReady={handleMapReady}
      />
      {/* Gesture Tab at the bottom */}
      <BottomSheet
        foodTrucks={foodTrucks}
        selectedTruck={selectedTruck}
        onSelectTruck={recenterOnTruck}
        onClearSelection={() => setSelectedTruck(null)}
      />
      {/* Recenter button in the bottom right side. */}
      <TouchableOpacity style={styles.recenterButton} onPress={recenterMap}>
        <View style={styles.recenterCircle} />
      </TouchableOpacity>
      {/* Scan button on the top right side. */}
      <TouchableOpacity
        style={styles.scanButton}
        onPress={() => navigation.navigate("ScanFoodTruck")}
      >
        <ScanIcon width={30} height={30} />
      </TouchableOpacity>
    </View>
  );
}
