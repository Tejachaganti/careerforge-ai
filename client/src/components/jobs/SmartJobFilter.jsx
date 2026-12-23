import { useState } from "react";
import { parseJobFilters } from "../../services/commandRouter.service";
import { Button } from "../ui/DesignSystem";
import {
  FiSearch,
  FiSliders,
  FiX,
  FiCheck,
  FiArrowRight,
  FiZap,
} from "react-icons/fi";

export function SmartJobFilter({ onSearch, currentFilters }) {
  const [naturalQuery, setNaturalQuery] = useState("");
  const [filters, setFilters] = useState(
    currentFilters || {
      role: "",
      experience: "Any",
      location: "",
      salary: "",
      skills: [],
      remote: false,
    }
  );
  const [isEditing, setIsEditing] = useState(false);

  // Parse natural language input into structured filter chips
  const handleParseQuery = (e) => {
    e?.preventDefault();
    if (!naturalQuery.trim()) return;

    const interpreted = parseJobFilters(naturalQuery);
    setFilters(interpreted);
    if (onSearch) {
      onSearch(interpreted);
    }
  };

  const handleApplyFilters = () => {
    setIsEditing(false);
    if (onSearch) {
      onSearch(filters);
    }
  };

  const handleRemoveSkill = (skillToRemove) => {
    setFilters((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skillToRemove),
    }));
  };

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 md:p-5 shadow-xs space-y-4">
      {/* Natural Language Search Bar */}
      <form onSubmit={handleParseQuery} className="flex items-center gap-2">
        <div className="relative flex-1">
          <FiZap className="absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-500 text-sm pointer-events-none" />
          <input
            type="text"
            value={naturalQuery}
            onChange={(e) => setNaturalQuery(e.target.value)}
            placeholder='e.g., "Find fresher frontend developer jobs in Hyderabad or remote, ₹4–8 LPA, React required"'
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-2.5 text-xs md:text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-100"
          />
        </div>

        <Button type="submit" variant="primary" size="sm" className="shrink-0">
          <FiSearch className="mr-1" /> Parse & Find
        </Button>
      </form>

      {/* Structured Interpreted Filters Bar */}
      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-slate-700 flex items-center gap-1.5 shrink-0">
            <FiSliders className="text-indigo-600" /> Active Filters:
          </span>

          {/* Role Chip */}
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 font-semibold">
            Role: <strong className="font-bold">{filters.role || "All Roles"}</strong>
          </span>

          {/* Experience Chip */}
          {filters.experience && filters.experience !== "Any" && (
            <span className="px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-800 font-semibold">
              Exp: <strong>{filters.experience}</strong>
            </span>
          )}

          {/* Location Chip */}
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
            Location: <strong>{filters.location || "All Locations"}</strong>
          </span>

          {/* Salary Chip */}
          {filters.salary && filters.salary !== "Competitive" && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
              Salary: <strong>{filters.salary}</strong>
            </span>
          )}

          {/* Min Match Chip */}
          {filters.minMatch && (
            <span className="px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 font-semibold">
              Min Match: <strong>{filters.minMatch}%+</strong>
            </span>
          )}

          {/* Skills */}
          {(filters.skills || []).map((sk) => (
            <span
              key={sk}
              className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-medium flex items-center gap-1"
            >
              {sk}
              {isEditing && (
                <button
                  type="button"
                  onClick={() => handleRemoveSkill(sk)}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <FiX className="text-xs" />
                </button>
              )}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setIsEditing(!isEditing)}
          >
            {isEditing ? "Close Editor" : "Edit Filters"}
          </Button>

          <Button
            type="button"
            variant="gradient"
            size="xs"
            onClick={handleApplyFilters}
          >
            Find Jobs <FiArrowRight className="ml-1" />
          </Button>
        </div>
      </div>

      {/* Inline Edit Filters Panel */}
      {isEditing && (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/30 p-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Target Role</label>
              <input
                type="text"
                value={filters.role}
                onChange={(e) => setFilters({ ...filters, role: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Location / Remote</label>
              <input
                type="text"
                value={filters.location}
                onChange={(e) => setFilters({ ...filters, location: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Experience</label>
              <select
                value={filters.experience}
                onChange={(e) => setFilters({ ...filters, experience: e.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
              >
                <option value="Any">Any Experience</option>
                <option value="Fresher">Fresher (0 years)</option>
                <option value="Mid-Level">Mid-Level (1-3 years)</option>
                <option value="Senior">Senior (4+ years)</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button variant="primary" size="xs" onClick={handleApplyFilters}>
              <FiCheck className="mr-1" /> Apply Changes
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default SmartJobFilter;
