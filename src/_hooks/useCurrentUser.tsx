import { useEffect, useState } from "react";
import { doc, onSnapshot, Timestamp } from "firebase/firestore";
import { firestore, useFirestore } from "../firebase/firebase";
import { getAuth, onAuthStateChanged, User } from "firebase/auth";

// ✅ Define Current User Type
export interface CurrentUser {
  id: string;
  username: string;
  usernameLower?: string;
  teamId?: number;
  team_id?: number;
  NFLTeamID?: number;
  NFLRole?: string;
  cbb_id?: number;
  NBATeamID?: number;
  NBARole?: string;
  CHLTeamID?: number;
  PHLTeamID?: number;
  PHLRole?: string;
  MLBOrgID?: number;
  CollegeBaseballOrgID?: number;
  IsRetro?: boolean;
  IsSubscribed?: boolean;
  roleID: string | null;
  email: string;
  DefaultLeague: string | null;
  IsBanned?: boolean;
  Reports?: number;
  createdAt: Timestamp;
  forumMutedUntil?: string | null;
  forumMutedUntilAt?: Timestamp | null;
  SimCFBMediaPoints?: number;
  SimNFLMediaPoints?: number;
  SimCBBMediaPoints?: number;
  SimNBAMediaPoints?: number;
  SimCHLMediaPoints?: number;
  SimPHLMediaPoints?: number;
  SimCBLMediaPoints?: number;
  SimMLBMediaPoints?: number;
  SimCLAXMediaPoints?: number;
  top5UserIds?: string[];
  selectedTitle?: string | null;
  forumAchievementIds?: string[];
  forumPostCount?: number;
  forumReactionCount?: number;
  status?: string;
  cfbCrootSubscriptionBenefit?: boolean;
  cbbCrootSubscriptionBenefit?: boolean;
  chlCrootSubscriptionBenefit?: boolean;
  newCFBUserCustomCrootBenefit?: boolean;
  newCBBUserCustomCrootBenefit?: boolean;
  newCHLUserCustomCrootBenefit?: boolean;
}
type UseCurrentUserReturn = [
  CurrentUser | null,
  React.Dispatch<React.SetStateAction<CurrentUser | null>>,
  boolean,
];

export const useCurrentUser = (): UseCurrentUserReturn => {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const auth = getAuth();

    const unsubscribeAuth = onAuthStateChanged(
      auth,
      async (user: User | null) => {
        if (user) {
          try {
            const userRef = doc(firestore, "users", user.uid);
            const unsubscribeSnapshot = onSnapshot(userRef, (docSnapshot) => {
              if (docSnapshot.exists()) {
                setCurrentUser({
                  id: docSnapshot.id,
                  ...docSnapshot.data(),
                } as CurrentUser);
              } else {
                setCurrentUser(null);
              }
              setIsLoading(false);
            });

            return () => unsubscribeSnapshot();
          } catch (err) {
            console.error("Failed to fetch user profile:", err);
            setCurrentUser(null);
          }
        } else {
          setCurrentUser(null); // Logged out
        }

        setIsLoading(false);
      },
    );

    return () => unsubscribeAuth();
  }, []);

  return [currentUser, setCurrentUser, isLoading];
};
