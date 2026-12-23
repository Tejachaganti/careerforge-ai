import {
  FiCode,
  FiServer,
  FiLayers,
  FiCpu,
  FiCheckCircle,
  FiCheckSquare,
  FiSliders,
  FiDatabase,
  FiActivity,
  FiTerminal,
  FiGlobe,
  FiGrid,
  FiTrendingUp,
  FiCompass,
  FiUserCheck,
  FiBookOpen,
  FiBriefcase,
  FiZap,
  FiPlusCircle,
  FiHelpCircle,
  FiLayout,
} from "react-icons/fi";

const ICON_MAP = {
  FiCode,
  FiServer,
  FiLayers,
  FiCpu,
  FiCheckCircle,
  FiCheckSquare,
  FiSliders,
  FiDatabase,
  FiActivity,
  FiTerminal,
  FiGlobe,
  FiGrid,
  FiTrendingUp,
  FiCompass,
  FiUserCheck,
  FiBookOpen,
  FiBriefcase,
  FiZap,
  FiPlusCircle,
  FiHelpCircle,
  FiLayout,
};

export default function RoleIcon({ name, className = "w-5 h-5 text-indigo-600" }) {
  const IconComponent = ICON_MAP[name] || FiCode;
  return <IconComponent className={className} />;
}

