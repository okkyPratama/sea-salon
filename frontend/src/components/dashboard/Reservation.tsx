import { API_URL } from "../../utils/config";
import React, { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth';
import Breadcrumb from './Breadcrumb';
import Table, { Column } from './Table';
import { Link } from 'react-router-dom';

interface Reservation {
  id: number;
  name: string;
  phone_number: string;
  service: string;
  date_time: string;
  branch_name: string;
}

const Reservation: React.FC = () => {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const { authAxios } = useAuth();

  useEffect(() => {
    const fetchReservations = async () => {
      try {
        const response = await authAxios.get(`${API_URL}/reservations`);
        setReservations(response.data);
        setStatus('ready');
      } catch (error) {
        console.error("Error fetching reservations:", error);
        setStatus('error');
      }
    };
    fetchReservations();
  }, [authAxios])

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  };
  
  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  };

  const columns:Column<Reservation>[] = [
    { header: "Name", accessor: "name" as keyof Reservation },
    { header: "Phone Number", accessor: "phone_number" as keyof Reservation },
    { header: "Service", accessor: "service" as keyof Reservation },
    {header: "Location", accessor: "branch_name" },
    { 
      header: "Date", 
      accessor: "date_time",
      cell: (value) => typeof value === 'string' ? formatDate(value) : 'Invalid Date'
    },
    {
      header: "Time",
      accessor: "date_time",
      cell: (value) => typeof value === 'string' ? formatTime(value) : 'Invalid Time'
    },
  ];

  const breadcrumbItems = [
    { label: "Dashboard", path: "/dashboard" },
    { label: "Reservations", path: "/dashboard/reservations" },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold mb-2">My Reservations</h2>
        <Link
          to="/dashboard/reservations/add"
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
        >
          Add Reservation
        </Link>
      </div>
      <Breadcrumb items={breadcrumbItems} />
      {status === 'loading' && (
        <p className="py-10 text-center text-sm text-gray-500">Loading reservations...</p>
      )}
      {status === 'error' && (
        <p className="p-6 mt-4 text-sm text-red-600 bg-white border rounded-lg" role="alert">
          Failed to load your reservations. Please refresh the page.
        </p>
      )}
      {status === 'ready' && reservations.length === 0 && (
        <div className="p-10 mt-4 text-center bg-white border border-gray-200 rounded-lg">
          <p className="font-semibold text-gray-900">No reservations yet</p>
          <p className="mt-1 text-sm text-gray-500">Book your first treatment and it will show up here.</p>
          <Link
            to="/dashboard/reservations/add"
            className="inline-block mt-4 bg-blue-500 hover:bg-blue-700 text-white text-sm font-bold py-2 px-4 rounded"
          >
            Make a Reservation
          </Link>
        </div>
      )}
      {status === 'ready' && reservations.length > 0 && (
        <Table<Reservation>
          columns={columns}
          data={reservations}
        />
      )}
    </div>
  )
}

export default Reservation