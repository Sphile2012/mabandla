/**
 * pages.config.js - Page routing configuration
 *
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 */
import { lazy } from 'react';
import __Layout from './Layout.jsx';

const About = lazy(() => import('./pages/About'));
const AdminUpload = lazy(() => import('./pages/AdminUpload'));
const Categories = lazy(() => import('./pages/Categories'));
const Certificates = lazy(() => import('./pages/Certificates'));
const ChangePassword = lazy(() => import('./pages/ChangePassword'));
const CompleteProfile = lazy(() => import('./pages/CompleteProfile'));
const ConfirmAccount = lazy(() => import('./pages/ConfirmAccount'));
const DailyChallenge = lazy(() => import('./pages/DailyChallenge'));
const DownloadApp = lazy(() => import('./pages/DownloadApp'));
const Favorites = lazy(() => import('./pages/Favorites'));
const Feedback = lazy(() => import('./pages/Feedback'));
const Flashcards = lazy(() => import('./pages/Flashcards'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const FormulaSheets = lazy(() => import('./pages/FormulaSheets'));
const Forum = lazy(() => import('./pages/Forum'));
const Home = lazy(() => import('./pages/Home'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Login = lazy(() => import('./pages/Login'));
const Messages = lazy(() => import('./pages/Messages'));
const OTPVerify = lazy(() => import('./pages/OTPVerify'));
const ParentPortal = lazy(() => import('./pages/ParentPortal'));
const PaymentSuccess = lazy(() => import('./pages/PaymentSuccess'));
const Practice = lazy(() => import('./pages/Practice'));
const Pricing = lazy(() => import('./pages/Pricing'));
const Profile = lazy(() => import('./pages/Profile'));
const PublicProfile = lazy(() => import('./pages/PublicProfile'));
const Register = lazy(() => import('./pages/Register'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const StudyGroups = lazy(() => import('./pages/StudyGroups'));
const VideoPlayer = lazy(() => import('./pages/VideoPlayer'));
const UserGuide = lazy(() => import('./pages/UserGuide'));
const WorkedExamples = lazy(() => import('./pages/WorkedExamples'));

export const PAGES = {
    "About": About,
    "AdminUpload": AdminUpload,
    "Categories": Categories,
    "Certificates": Certificates,
    "ChangePassword": ChangePassword,
    "CompleteProfile": CompleteProfile,
    "ConfirmAccount": ConfirmAccount,
    "DailyChallenge": DailyChallenge,
    "DownloadApp": DownloadApp,
    "Favorites": Favorites,
    "Feedback": Feedback,
    "Flashcards": Flashcards,
    "ForgotPassword": ForgotPassword,
    "FormulaSheets": FormulaSheets,
    "Forum": Forum,
    "Home": Home,
    "Leaderboard": Leaderboard,
    "Login": Login,
    "Messages": Messages,
    "OTPVerify": OTPVerify,
    "ParentPortal": ParentPortal,
    "PaymentSuccess": PaymentSuccess,
    "Practice": Practice,
    "Pricing": Pricing,
    "Profile": Profile,
    "PublicProfile": PublicProfile,
    "Register": Register,
    "ResetPassword": ResetPassword,
    "StudentDashboard": StudentDashboard,
    "StudyGroups": StudyGroups,
    "VideoPlayer": VideoPlayer,
    "UserGuide": UserGuide,
    "WorkedExamples": WorkedExamples,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};