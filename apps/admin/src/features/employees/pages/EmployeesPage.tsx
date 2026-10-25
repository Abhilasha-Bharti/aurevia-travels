// actual replacement:
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/store';
import { fetchEmployees } from '../store/employeeSlice';
import { RoleBadge } from '@/components/common/RoleBadge';
import { Permission } from '@aurevia/shared-types';
import { Link } from 'react-router-dom';
import { CreateEmployeeModal } from '../components/CreateEmployeeModal';

export function EmployeesPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { employees, isLoading, error, pagination } = useSelector((state: RootState) => state.employees);
  const { user } = useSelector((state: RootState) => state.auth);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Use permissions array if available, otherwise fallback to simple role logic
  // Since we added `permissions` to AuthUser type, TS knows about it
  const canCreate = user?.permissions?.includes(Permission.USERS_CREATE) || user?.role === 'super_admin';
  const canUpdate = user?.permissions?.includes(Permission.USERS_UPDATE) || user?.role === 'super_admin';

  useEffect(() => {
    dispatch(fetchEmployees({ page, limit: 10, search, sortBy: 'createdAt', sortOrder: 'desc' }));
  }, [dispatch, page, search]);

  return (
    <div className="p-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Employees</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage system users and access control
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Link
            to="/roles"
            className="text-sm font-medium text-blue-600 hover:text-blue-500"
          >
            View Permissions Matrix &rarr;
          </Link>
          {canCreate && (
            <button
              className="rounded-md bg-[#0B2345] px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              onClick={() => setIsModalOpen(true)}
            >
              Add Employee
            </button>
          )}
        </div>
      </div>

      {isModalOpen && <CreateEmployeeModal onClose={() => setIsModalOpen(false)} />}

      {error && (
        <div className="mb-6 rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="mb-6">
        <input
          type="text"
          placeholder="Search by name or email..."
          className="w-full max-w-md rounded-md border border-slate-300 px-4 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                Employee
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                Role
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                Department
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-sm text-slate-500">
                  Loading employees...
                </td>
              </tr>
            ) : employees.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-sm text-slate-500">
                  No employees found.
                </td>
              </tr>
            ) : (
              employees.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-6 py-4">
                    <div className="flex items-center">
                      <div className="h-10 w-10 flex-shrink-0">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-lg font-medium text-slate-600">
                          {emp.firstName.charAt(0)}{emp.lastName.charAt(0)}
                        </div>
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-slate-900">
                          {emp.firstName} {emp.lastName}
                        </div>
                        <div className="text-sm text-slate-500">{emp.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <RoleBadge role={emp.role} />
                    <div className="mt-1 text-xs text-slate-500">{emp.designation}</div>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-500">
                    {emp.department || '-'}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <span
                      className={`inline-flex rounded-full px-2 text-xs font-semibold leading-5 ${emp.status === 'active'
                          ? 'bg-green-100 text-green-800'
                          : emp.status === 'suspended'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                    >
                      {emp.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-medium">
                    {canUpdate ? (
                      <button className="text-blue-600 hover:text-blue-900">
                        Edit
                      </button>
                    ) : (
                      <span className="text-slate-400">View</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-sm text-slate-700">
            Showing <span className="font-medium">{(page - 1) * 10 + 1}</span> to <span className="font-medium">{Math.min(page * 10, pagination.total)}</span> of <span className="font-medium">{pagination.total}</span> results
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={!pagination.hasPrev}
              className="rounded-md border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={!pagination.hasNext}
              className="rounded-md border border-slate-300 bg-white px-3 py-1 text-sm text-slate-700 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
