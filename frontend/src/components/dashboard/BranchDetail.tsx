import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { API_URL } from "../../utils/config";
import { getErrorMessage } from "../../utils/errors";
import { useAuth } from "../../hooks/useAuth";
import Breadcrumb from "./Breadcrumb";

interface Branch {
  id: number;
  branch_name: string;
  branch_location: string;
  opening_time: string;
  closing_time: string;
}

interface BranchService {
  id: number;
  name: string;
  duration_per_session: string;
}

type FormState = Omit<Branch, "id">;

const hhmm = (time: string) => time.slice(0, 5);

// "01:30:00" -> "1 hr 30 min"
const formatDuration = (time: string): string => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  const parts = [];
  if (h) parts.push(`${h} hr`);
  if (m) parts.push(`${m} min`);
  return parts.join(" ") || "0 min";
};

const toForm = (branch: Branch): FormState => ({
  branch_name: branch.branch_name,
  branch_location: branch.branch_location,
  opening_time: hhmm(branch.opening_time),
  closing_time: hhmm(branch.closing_time),
});

const inputClasses =
  "bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5";

const BranchDetail: React.FC = () => {
  const { id } = useParams();
  const { authAxios } = useAuth();
  const [branch, setBranch] = useState<Branch | null>(null);
  const [services, setServices] = useState<BranchService[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "warning" | "error"; text: string } | null>(null);
  const navigate = useNavigate();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [branchResponse, servicesResponse] = await Promise.all([
          authAxios.get(`${API_URL}/branches/${id}`),
          authAxios.get(`${API_URL}/branch-services/${id}`),
        ]);
        setBranch(branchResponse.data);
        setServices(
          [...servicesResponse.data].sort((a: BranchService, b: BranchService) => a.name.localeCompare(b.name))
        );
      } catch (error) {
        console.error("Error loading branch:", error);
        setLoadError(getErrorMessage(error, "Failed to load this branch."));
      }
    };
    load();
  }, [authAxios, id]);

  const startEditing = () => {
    if (!branch) return;
    setForm(toForm(branch));
    setMessage(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setForm(null);
    setMessage(null);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => (prev ? { ...prev, [name]: value } : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || isSaving) return;
    if (form.opening_time >= form.closing_time) {
      setMessage({ type: "error", text: "Closing time must be later than opening time." });
      return;
    }
    setIsSaving(true);
    setMessage(null);
    try {
      const response = await authAxios.put(`${API_URL}/branches/${id}`, {
        ...form,
        opening_time: `${form.opening_time}:00`,
        closing_time: `${form.closing_time}:00`,
      });
      const { reservations_outside_hours: outside = 0, ...updated } = response.data;
      setBranch(updated);
      setIsEditing(false);
      setForm(null);
      setMessage(
        outside > 0
          ? {
              type: "warning",
              text: `Branch updated. ${outside} upcoming ${outside === 1 ? "reservation falls" : "reservations fall"} outside the new opening hours and may need to be rescheduled.`,
            }
          : { type: "success", text: "Branch updated successfully." }
      );
    } catch (error) {
      console.error("Error updating branch:", error);
      setMessage({ type: "error", text: getErrorMessage(error, "Failed to update branch. Please try again.") });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const response = await authAxios.delete(`${API_URL}/branches/${id}`);
      const { branch_name, services_removed } = response.data;
      navigate("/dashboard/branch", {
        state: {
          message: `${branch_name} was deleted${
            services_removed > 0 ? ` along with ${services_removed} ${services_removed === 1 ? "service" : "services"}` : ""
          }.`,
        },
      });
    } catch (error) {
      console.error("Error deleting branch:", error);
      setDeleteError(getErrorMessage(error, "Failed to delete branch. Please try again."));
      setIsDeleting(false);
    }
  };

  const closeDeleteConfirm = useCallback(() => {
    if (isDeleting) return;
    setShowDeleteConfirm(false);
    setDeleteError(null);
  }, [isDeleting]);

  // Delete dialog: focus "Cancel" (the safe choice) when it opens, close on Esc.
  useEffect(() => {
    if (!showDeleteConfirm) return;
    cancelDeleteRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDeleteConfirm();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [showDeleteConfirm, closeDeleteConfirm]);

  const breadcrumbItems = [
    { label: "Dashboard", path: "/dashboard" },
    { label: "Branch", path: "/dashboard/branch" },
    { label: branch?.branch_name ?? "Detail", path: `/dashboard/branch/${id}` },
  ];

  if (loadError) {
    return (
      <div>
        <Breadcrumb items={breadcrumbItems} />
        <div className="p-6 mt-4 bg-white border rounded-lg">
          <p className="text-sm text-red-600" role="alert">{loadError}</p>
          <Link to="/dashboard/branch" className="inline-block mt-3 text-sm font-semibold text-blue-600 hover:text-blue-800">
            &larr; Back to branches
          </Link>
        </div>
      </div>
    );
  }

  if (!branch) {
    return <p className="py-10 text-center text-sm text-gray-500">Loading branch...</p>;
  }

  const messageStyles = {
    success: "bg-green-50 border-green-200 text-green-800",
    warning: "bg-yellow-50 border-yellow-200 text-yellow-800",
    error: "bg-red-50 border-red-200 text-red-700",
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 justify-between items-center mb-4">
        <h2 className="min-w-0 text-2xl font-bold break-words">{branch.branch_name}</h2>
        <Link to="/dashboard/branch" className="text-sm font-semibold text-blue-600 hover:text-blue-800">
          &larr; Back to branches
        </Link>
      </div>
      <Breadcrumb items={breadcrumbItems} />

      {message && (
        <div className={`flex items-start justify-between gap-4 p-4 mt-4 text-sm border rounded-lg ${messageStyles[message.type]}`} role="status">
          <span>{message.text}</span>
          <button type="button" onClick={() => setMessage(null)} aria-label="Dismiss" className="font-bold leading-none">
            &times;
          </button>
        </div>
      )}

      <div className="grid gap-6 mt-4 lg:grid-cols-5">
        {/* Branch information */}
        <section className="lg:col-span-3 p-6 bg-white border border-gray-200 rounded-lg shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-semibold text-gray-900">Branch Information</h3>
            {!isEditing && (
              <button
                type="button"
                onClick={startEditing}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 focus:ring-4 focus:outline-none focus:ring-blue-300"
              >
                Edit
              </button>
            )}
          </div>

          {isEditing && form ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="branch_name" className="block mb-2 text-sm font-medium text-gray-900">Branch Name</label>
                <input id="branch_name" name="branch_name" type="text" maxLength={100} value={form.branch_name} onChange={handleChange} className={inputClasses} required />
              </div>
              <div>
                <label htmlFor="branch_location" className="block mb-2 text-sm font-medium text-gray-900">Location</label>
                <input id="branch_location" name="branch_location" type="text" maxLength={100} value={form.branch_location} onChange={handleChange} className={inputClasses} required />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="opening_time" className="block mb-2 text-sm font-medium text-gray-900">Opening Time</label>
                  <input id="opening_time" name="opening_time" type="time" value={form.opening_time} onChange={handleChange} className={inputClasses} required />
                </div>
                <div>
                  <label htmlFor="closing_time" className="block mb-2 text-sm font-medium text-gray-900">Closing Time</label>
                  <input id="closing_time" name="closing_time" type="time" value={form.closing_time} onChange={handleChange} className={inputClasses} required />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 focus:ring-4 focus:outline-none focus:ring-blue-300 disabled:opacity-60"
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </button>
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={isSaving}
                  className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <dl className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium tracking-wide uppercase text-gray-500">Branch Name</dt>
                <dd className="mt-1 text-gray-900 break-words">{branch.branch_name}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium tracking-wide uppercase text-gray-500">Location</dt>
                <dd className="mt-1 text-gray-900 break-words">{branch.branch_location}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium tracking-wide uppercase text-gray-500">Opening Time</dt>
                <dd className="mt-1 text-gray-900">{hhmm(branch.opening_time)}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium tracking-wide uppercase text-gray-500">Closing Time</dt>
                <dd className="mt-1 text-gray-900">{hhmm(branch.closing_time)}</dd>
              </div>
            </dl>
          )}
        </section>

        {/* Services offered */}
        <section className="lg:col-span-2 p-6 bg-white border border-gray-200 rounded-lg shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Services <span className="text-sm font-normal text-gray-500">({services.length})</span>
            </h3>
            <Link to={`/dashboard/services/add?branchId=${branch.id}`} className="text-sm font-semibold text-blue-600 hover:text-blue-800">
              + Add service
            </Link>
          </div>
          {services.length === 0 ? (
            <p className="text-sm text-gray-500">This branch doesn't offer any services yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {services.map((service) => (
                <li key={service.id} className="flex justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 text-gray-900 break-words">{service.name}</span>
                  <span className="shrink-0 text-gray-500">{formatDuration(service.duration_per_session)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Danger zone */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 mt-6 bg-white border border-red-200 rounded-lg shadow-sm">
        <div>
          <h3 className="text-lg font-semibold text-red-700">Delete this branch</h3>
          <p className="mt-1 text-sm text-gray-600">
            Removes the branch and its services. Past reservations stay in customers' history.
            Branches with upcoming reservations can't be deleted.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowDeleteConfirm(true)}
          className="shrink-0 px-5 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 focus:ring-4 focus:outline-none focus:ring-red-300"
        >
          Delete Branch
        </button>
      </section>

      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50"
          onClick={closeDeleteConfirm}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-branch-title"
            className="w-full max-w-md p-6 bg-white rounded-lg shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-branch-title" className="text-lg font-semibold text-gray-900 break-words">
              Delete {branch.branch_name}?
            </h3>
            <p className="mt-2 text-sm text-gray-600">
              This permanently removes the branch
              {services.length > 0 && (
                <> and its {services.length} {services.length === 1 ? "service" : "services"}</>
              )}
              . Past reservations are kept in customers' history. This can't be undone.
            </p>
            {deleteError && (
              <p className="p-3 mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg" role="alert">
                {deleteError}
              </p>
            )}
            <div className="flex justify-end gap-3 mt-6">
              <button
                ref={cancelDeleteRef}
                type="button"
                onClick={closeDeleteConfirm}
                disabled={isDeleting}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 focus:ring-4 focus:outline-none focus:ring-red-300 disabled:opacity-60"
              >
                {isDeleting ? "Deleting..." : "Delete Branch"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BranchDetail;
