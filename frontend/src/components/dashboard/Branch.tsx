import { API_URL } from "../../utils/config";
import axios from "axios";
import React, { useEffect, useState } from "react";
import Table, { Column } from "./Table";
import Breadcrumb from "./Breadcrumb";
import { Link, useLocation, useNavigate } from "react-router-dom";

interface Branch {
  id: number;
  branch_name: string;
  branch_location: string;
  opening_time: string;
  closing_time: string;
}

const Branch: React.FC = () => {
  const [branches, setBranches] = useState<Branch[]>([]);
  const navigate = useNavigate();
  const location = useLocation();
  // Message passed from another page, e.g. after deleting a branch.
  const [flash, setFlash] = useState<string | null>(
    (location.state as { message?: string } | null)?.message ?? null
  );

  useEffect(() => {
    // Clear the router state so the message doesn't come back on refresh.
    if (location.state) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const response = await axios.get(`${API_URL}/branches`);
        setBranches(response.data);
      } catch (error) {
        console.error("Error fetching branches:", error);
      }
    };

    fetchBranches();
  }, []);

  // "09:00:00" -> "09:00"
  const formatTime = (value: Branch[keyof Branch]) => String(value).slice(0, 5);

  const columns: Column<Branch>[] = [
    { header: "Branch Name", accessor: "branch_name" },
    { header: "Location", accessor: "branch_location" },
    { header: "Opening Time", accessor: "opening_time", cell: formatTime },
    { header: "Closing Time", accessor: "closing_time", cell: formatTime },
  ];

  const handleViewDetail = (branch: Branch) => {
    navigate(`/dashboard/branch/${branch.id}`);
  };

  const breadcrumbItems = [
    { label: "Dashboard", path: "/dashboard" },
    { label: "Branch", path: "/dashboard/branch" },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold mb-2">Branch</h2>

        <Link
          to="/dashboard/branch/add"
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
        >
          Add Branch
        </Link>
      </div>
      <Breadcrumb items={breadcrumbItems} />
      {flash && (
        <div className="flex items-start justify-between gap-4 p-4 my-4 text-sm text-green-800 bg-green-50 border border-green-200 rounded-lg" role="status">
          <span>{flash}</span>
          <button type="button" onClick={() => setFlash(null)} aria-label="Dismiss" className="font-bold leading-none">
            &times;
          </button>
        </div>
      )}
      <Table<Branch>
        columns={columns}
        data={branches}
        onViewDetail={handleViewDetail}
      />
    </div>
  );
};

export default Branch;
