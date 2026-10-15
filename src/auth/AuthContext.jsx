import { createContext, useContext, useState } from 'react';
import { hasAuthToken } from '../services/apiClient.js';
import { getCurrentUser, logoutUser } from '../services/userService.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loadingProfile, setLoadingProfile] = useState(true);
}