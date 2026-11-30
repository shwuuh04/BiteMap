// this is the SearchScreen. it handles user inputs, searching, and displays the search history which is stored locally in AsyncStorage. 
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useTheme } from "@react-navigation/native";
import { useCallback, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { searchStyles as styles } from "./styles.js";

const SEARCH_HISTORY_KEY = "bitemap.searchHistory";

// Function to get the search history list from AsyncStorage
// SEARCH_HISTORY_KEY is the name of the key
// each term is saved under this key in JSON format, which needs to be parsed into an array in order to be used
// the array is returned as 'history'
async function getSearchHistory() {
  const savedHistory = await AsyncStorage.getItem(SEARCH_HISTORY_KEY);
  const history = savedHistory ? JSON.parse(savedHistory) : [];

  if (
    !Array.isArray(history) ||
    !history.every((entry) => typeof entry === "string")
  ) {
    throw new Error("Saved search history has an invalid format.");
  }

  return history;
}

// Function to delete a specific item from the search history using the X button. This searches the AsyncStorage history list for a matching index and removes it.
async function deleteSearchHistory(index) {
  const history = await getSearchHistory();
  const updatedHistory = history.filter(
    (_, historyIndex) => historyIndex !== index,
  );
  await AsyncStorage.setItem(
    SEARCH_HISTORY_KEY,
    JSON.stringify(updatedHistory),
  );
  return updatedHistory;
}

// Function to add a search term to the history
// first, trim any blank spaces from the term
// then get the list from the getSearchHistory() function
// add the new search term to the end of the list
// convert it back into JSON before storing it in AsyncStorage
// then the function returns the 'updatedHistory' array, which is displayed on the search page
async function addSearchTerm(term) {
  const normalizedTerm = term.trim();
  if (!normalizedTerm) return null;

  const history = await getSearchHistory();
  const updatedHistory = [...history, normalizedTerm];
  await AsyncStorage.setItem(
    SEARCH_HISTORY_KEY,
    JSON.stringify(updatedHistory),
  );
  return updatedHistory;
}

// Function that clears search history by deleting the entire SEARCH_HISTORY_KEY (array) from AsyncStorage
// exported so the settings page can access the function for the clear search history button
export async function clearSearchHistory() {
  await AsyncStorage.removeItem(SEARCH_HISTORY_KEY);
}

// Function for the screen!!
export default function SearchScreen({ navigation }) {
  const [search, setSearch] = useState("");
  const [searchHistory, setSearchHistory] = useState([]);
  const [searchVersion, setSearchVersion] = useState(0);
  const { colors, dark } = useTheme();
  const historyTextStyle = dark
    ? styles.historyTextDark
    : styles.historyTextLight;
  const historyIconStyle = dark ? styles.historyIconDark : styles.historyIcon;
  const deleteIconStyle = dark ? styles.deleteIconDark : styles.deleteIcon;

  // When this screen is in focus, get the latest search history and update it
  // this is necessary to ensure the history is displayed properly on the screen
  useFocusEffect(
    useCallback(() => {
      let isFocused = true;

      getSearchHistory()
        .then((history) => {
          if (isFocused) setSearchHistory(history);
        })
        .catch(() => {
          Alert.alert(
            "Search history unavailable",
            "Your saved searches couldn't be loaded.",
          );
        });

      return () => {
        isFocused = false;
      };
    }, []),
  );

  // This function navigates to the MapScreen with the user's search term. searchVersion+1 ensures that searching for the same term again refreshes the map (in case the user searches for the same term consecutively)
  function openMapSearch(searchTerm) {
    const nextVersion = searchVersion + 1;
    setSearchVersion(nextVersion);
    navigation.navigate("Map", {
      searchQuery: searchTerm,
      searchVersion: nextVersion,
    });
  }

  // Actual view
  return (
    <View style={[styles.screen, dark ? styles.screenDark : styles.screenLight]}>
      <Text style={styles.header}>FIND A BITE NEAR YOU!</Text>

      {/* Search bar */}
      <TextInput
        placeholder="Search..."
        style={[
          styles.searchBar,
          dark ? styles.searchBarDark : styles.searchBarLight,
        ]}
        placeholderTextColor={colors.text}
        value={search}
        onChangeText={setSearch}
      />

      {/* Search button. Pressing does these things:
      - Adds the search term to the search history via addSearchTerm(searchTerm)
      - Updates the search history array using setSearchHistory(updatedHistory)
      - Clears the search bar's current text
      - Navigates to the Map page and passes the search term to be used to display the result*/}
      <TouchableOpacity
        style={styles.searchButton}
        onPress={async () => {
          const searchTerm = search.trim();
          if (!searchTerm) {
            Alert.alert("Enter a search", "Type a food truck name or cuisine.");
            return;
          }

          try {
            const updatedHistory = await addSearchTerm(searchTerm);
            if (updatedHistory) setSearchHistory(updatedHistory);
          } catch {
            Alert.alert(
              "Search history unavailable",
              "Your search couldn't be saved.",
            );
          }

          setSearch("");
          openMapSearch(searchTerm);
        }}
      >
        <Text style={styles.searchButtonText}>Search</Text>
      </TouchableOpacity>

      {/* A flatlist displays the recent search terms, drawing from AsyncStorage */}
      <FlatList
        data={searchHistory}
        keyExtractor={(item, index) => `${index}-${item}`}
        ListEmptyComponent={
          <View style={styles.emptyHistory}>
            <Image
              source={require("../assets/noSearchHistory.png")}
              style={styles.emptyHistoryImage}
              resizeMode="contain"
            />
            <Text style={[styles.blankHistoryText, historyTextStyle]}>
              No search history
            </Text>
          </View>
        }
        renderItem={({ item, index }) => (
          <View style={[styles.historyBox, dark && styles.historyBoxDark]}>
            <View style={styles.historyItemRow}>
              {/* the search history is displayed with a history icon and the text, this spans the width of the row so tapping the entire row will trigger a search for that term */}
              <TouchableOpacity
                style={styles.historySearchButton}
                onPress={() => openMapSearch(item)}
              >
                <Image
                  source={require("../assets/historyIcon.png")}
                  style={historyIconStyle}
                />
                <Text style={historyTextStyle}>{item}</Text>
              </TouchableOpacity>
              {/* the delete button on the right side */}
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={async () => {
                  try {
                    const updatedHistory = await deleteSearchHistory(index);
                    setSearchHistory(updatedHistory);
                  } catch {
                    Alert.alert("Couldn't delete search", "Please try again.");
                  }
                }}
              >
                <Image
                  source={require("../assets/deleteIcon.png")}
                  style={deleteIconStyle}
                />
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
}
