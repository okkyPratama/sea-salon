import { API_URL } from "../../utils/config";
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import Breadcrumb from "./Breadcrumb";
import { Link } from "react-router-dom";

// Shape returned by GET /branches-services
interface BranchService {
  id: number;
  name: string;
  duration: string;
}

interface BranchWithServices {
  id: number;
  branch_name: string;
  branch_location: string;
  opening_time: string;
  closing_time: string;
  services: BranchService[];
}

const PAGE_SIZE = 9;

// "01:30:00" -> "1 hr 30 min", "00:45:00" -> "45 min"
const formatDuration = (time: string): string => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  const parts = [];
  if (h) parts.push(`${h} hr`);
  if (m) parts.push(`${m} min`);
  return parts.join(" ") || "0 min";
};

const hhmm = (time: string) => time.slice(0, 5);

const BranchCard: React.FC<{ branch: BranchWithServices; query: string }> = ({ branch, query }) => (
  <article className="flex flex-col overflow-hidden bg-white border border-gray-200 rounded-xl shadow-sm">
    {/* Header styled like a location tile: name and area in white on a dark backdrop */}
    <div className="relative px-5 pt-5 pb-6 bg-gradient-to-br from-gray-800 via-gray-800 to-cyan-800 text-white">
      <h3 className="text-lg font-semibold">{branch.branch_name}</h3>
      <p className="mt-1 text-sm text-white/75">{branch.branch_location}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-xs text-white/90">
        <span className="inline-flex items-center gap-1.5">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
          </svg>
          {hhmm(branch.opening_time)} &ndash; {hhmm(branch.closing_time)}
        </span>
        <span>
          {branch.services.length} {branch.services.length === 1 ? "service" : "services"}
        </span>
      </div>
    </div>

    <div className="flex-1 p-5">
      {branch.services.length === 0 ? (
        <p className="text-sm text-gray-500">No services yet.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {branch.services.map((service) => {
            const isMatch = query !== "" && service.name.toLowerCase().includes(query);
            return (
              <li
                key={service.id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full border ${
                  isMatch
                    ? "bg-cyan-50 border-cyan-300 text-cyan-800"
                    : "bg-gray-50 border-gray-200 text-gray-700"
                }`}
              >
                <span className="font-medium">{service.name}</span>
                <span className="text-gray-400" aria-hidden="true">&middot;</span>
                <span className="text-gray-500">{formatDuration(service.duration)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>

    <div className="px-5 py-3 border-t border-gray-100">
      <Link
        to={`/dashboard/services/add?branchId=${branch.id}`}
        className="text-sm font-semibold text-blue-600 hover:text-blue-800"
      >
        + Add service
      </Link>
    </div>
  </article>
);

const AdminServices: React.FC = () => {
  const [branches, setBranches] = useState<BranchWithServices[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchBranchesAndServices = async () => {
      try {
        const response = await axios.get(`${API_URL}/branches-services`);
        const data: BranchWithServices[] = Array.isArray(response.data) ? response.data : [];
        setBranches(
          data
            .map((branch) => ({
              ...branch,
              services: [...branch.services].sort((a, b) => a.name.localeCompare(b.name)),
            }))
            .sort((a, b) => a.branch_name.localeCompare(b.branch_name))
        );
      } catch (error) {
        console.error("Error fetching branches and services:", error);
        setLoadError("Failed to load services. Please refresh the page.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchBranchesAndServices();
  }, []);

  // Distinct services across all branches, with how many branches offer each.
  const serviceOptions = useMemo(() => {
    const counts = new Map<string, number>();
    branches.forEach((branch) =>
      branch.services.forEach((s) => counts.set(s.name, (counts.get(s.name) ?? 0) + 1))
    );
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [branches]);

  const query = search.trim().toLowerCase();

  const filteredBranches = useMemo(
    () =>
      branches.filter(
        (branch) =>
          (serviceFilter === "all" || branch.services.some((s) => s.name === serviceFilter)) &&
          (!query ||
            branch.branch_name.toLowerCase().includes(query) ||
            branch.branch_location.toLowerCase().includes(query) ||
            branch.services.some((s) => s.name.toLowerCase().includes(query)))
      ),
    [branches, serviceFilter, query]
  );

  const totalPages = Math.max(1, Math.ceil(filteredBranches.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageBranches = filteredBranches.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const firstShown = filteredBranches.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastShown = Math.min(currentPage * PAGE_SIZE, filteredBranches.length);
  const isFiltered = query !== "" || serviceFilter !== "all";

  const breadcrumbItems = [
    { label: "Dashboard", path: "/dashboard" },
    { label: "Services", path: "/dashboard/services" },
  ];

  const resetFilters = () => {
    setSearch("");
    setServiceFilter("all");
    setPage(1);
  };

  return (
    <>
      <div className="flex flex-wrap gap-2 justify-between items-center mb-4">
        <div>
          <h2 className="text-2xl font-bold">Services</h2>
          {!isLoading && !loadError && (
            <p className="text-sm text-gray-500">
              {serviceOptions.length} services across {branches.length} branches
            </p>
          )}
        </div>
        <Link
          to="/dashboard/services/add"
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
        >
          Add Service
        </Link>
      </div>
      <Breadcrumb items={breadcrumbItems} />

      <div className="flex flex-col sm:flex-row gap-3 my-4">
        <div className="relative flex-1">
          <label htmlFor="service-search" className="sr-only">
            Search branches or services
          </label>
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
          </svg>
          <input
            id="service-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by branch, location or service"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
        <div className="sm:w-72">
          <label htmlFor="service-filter" className="sr-only">
            Show branches offering a service
          </label>
          <select
            id="service-filter"
            value={serviceFilter}
            onChange={(e) => {
              setServiceFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">All services</option>
            {serviceOptions.map(([name, count]) => (
              <option key={name} value={name}>
                {name} ({count} {count === 1 ? "branch" : "branches"})
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <p className="py-10 text-center text-sm text-gray-500">Loading services...</p>
      ) : loadError ? (
        <p className="py-10 text-center text-sm text-red-600" role="alert">
          {loadError}
        </p>
      ) : filteredBranches.length === 0 ? (
        <div className="flex flex-col items-center py-10 text-center bg-white border rounded-lg">
          <img src="/images/no-data.png" alt="" className="w-32 mb-4" />
          <p className="text-sm text-gray-600">
            {isFiltered ? "No branches match your filters." : "No branches have been added yet."}
          </p>
          {isFiltered && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 text-sm font-semibold text-blue-600 hover:text-blue-800"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {pageBranches.map((branch) => (
              <BranchCard key={branch.id} branch={branch} query={query} />
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 items-center justify-between mt-6 text-sm text-gray-600">
            <p>
              Showing <span className="font-semibold">{firstShown}</span>-
              <span className="font-semibold">{lastShown}</span> of{" "}
              <span className="font-semibold">{filteredBranches.length}</span> branches
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span>
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
};

export default AdminServices;
