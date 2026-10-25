import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { X } from 'lucide-react';
import { createEmployee } from '../store/employeeSlice';
import type { AppDispatch } from '@/store';
import { createEmployeeSchema } from '@aurevia/validation';
import { INTERNAL_ROLES, ROLE_DISPLAY } from '@aurevia/shared-types';

interface CreateEmployeeModalProps {
  onClose: () => void;
}

export function CreateEmployeeModal({ onClose }: CreateEmployeeModalProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    role: INTERNAL_ROLES[1], // default to something valid like 'admin' or let it be the first
    department: '',
    designation: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const result = createEmployeeSchema.safeParse(formData);
    if (!result.success) {
      setError(result.error.errors[0].message);
      return;
    }

    try {
      setIsLoading(true);
      const res = await dispatch(createEmployee(formData as any));
      if (createEmployee.fulfilled.match(res)) {
        onClose();
      } else {
        setError(res.payload as string || 'Failed to create employee');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-xl font-bold text-slate-900">Add New Employee</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-500 focus:outline-none"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          <p className="mb-6 text-sm text-slate-500">
            Create an account for a new employee. Provide a temporary password which the employee should change upon their first login.
          </p>

          {error && (
            <div className="mb-6 rounded-md bg-red-50 p-4 text-sm font-medium text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* EMPLOYEE INFORMATION */}
            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Employee Information</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">First Name <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleChange}
                    required
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-500 text-sm focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Last Name <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleChange}
                    required
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-500 text-sm focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">Email Address <span className="text-red-500">*</span></label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-500 text-sm focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Phone</label>
                  <input
                    type="text"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-500 text-sm focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
                  />
                </div>
              </div>
            </div>

            {/* ROLE & ACCESS */}
            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Role & Access</h3>
              <div>
                <label className="block text-sm font-medium text-slate-700">System Role <span className="text-red-500">*</span></label>
                <select
                  name="role"
                  value={formData.role}
                  onChange={handleChange}
                  required
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
                >
                  {INTERNAL_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_DISPLAY[role]?.label || role}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">Department</label>
                  <input
                    type="text"
                    name="department"
                    value={formData.department}
                    onChange={handleChange}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-500 text-sm focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Designation</label>
                  <input
                    type="text"
                    name="designation"
                    value={formData.designation}
                    onChange={handleChange}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-500 text-sm focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
                  />
                </div>
              </div>
            </div>

            {/* ACCOUNT */}
            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Account Security</h3>
              <div>
                <label className="block text-sm font-medium text-slate-700">Temporary Password <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  placeholder="Enter a secure temporary password"
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-500 text-sm focus:border-[#0B2345] focus:outline-none focus:ring-1 focus:ring-[#0B2345]"
                />
              </div>
            </div>

            <div className="mt-8 flex justify-end gap-3 border-t border-slate-200 pt-6">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="rounded-md bg-[#0B2345] px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0B2345] focus:ring-offset-2 disabled:opacity-70"
              >
                {isLoading ? 'Creating...' : 'Create Employee'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
