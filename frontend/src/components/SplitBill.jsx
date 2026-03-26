import React, { useState, useEffect } from 'react';
import { FaPlus, FaCheck } from 'react-icons/fa';
import { addExpense, getPlanExpenses } from '../services/groups';

function SplitBill({ planId, members = [] }) {
  const [expenses, setExpenses] = useState([]);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newExpense, setNewExpense] = useState({
    title: '',
    amount: '',
    split_type: 'equal'
  });

  useEffect(() => {
    loadExpenses();
  }, [planId]);

  const loadExpenses = async () => {
    try {
      setLoading(true);
      const data = await getPlanExpenses(planId);
      setExpenses(data || []);
    } catch (error) {
      console.error('Error loading expenses:', error);
      setExpenses([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!members.length) {
      alert('No members found in this group');
      return;
    }

    const amount = parseFloat(newExpense.amount);
    if (!amount || amount <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    const splitAmount = Number((amount / members.length).toFixed(2));
    const totalAssigned = Number((splitAmount * members.length).toFixed(2));
    const remainder = Number((amount - totalAssigned).toFixed(2));

    const splits = members.map((m, index) => ({
      user_id: m.id,
      amount: index === 0 ? Number((splitAmount + remainder).toFixed(2)) : splitAmount
    }));

    try {
      setSaving(true);
      await addExpense({
        plan_id: parseInt(planId),
        title: newExpense.title.trim(),
        amount,
        split_type: newExpense.split_type,
        splits
      });

      setShowAddExpense(false);
      setNewExpense({ title: '', amount: '', split_type: 'equal' });
      await loadExpenses();
    } catch (error) {
      console.error('Error adding expense:', error);
      alert('Error adding expense');
    } finally {
      setSaving(false);
    }
  };

  const calculateBalance = () => {
    const balances = {};

    members.forEach((m) => {
      balances[m.id] = { owed: 0, paid: 0 };
    });

    expenses.forEach((exp) => {
      if (!balances[exp.paid_by]) {
        balances[exp.paid_by] = { owed: 0, paid: 0 };
      }
      balances[exp.paid_by].paid += exp.amount;

      (exp.splits || []).forEach((split) => {
        if (!balances[split.user_id]) {
          balances[split.user_id] = { owed: 0, paid: 0 };
        }
        if (split.user_id !== exp.paid_by) {
          balances[split.user_id].owed += split.amount;
        }
      });
    });

    return balances;
  };

  const balances = calculateBalance();
  const currentUserId = parseInt(localStorage.getItem('userId'));

  if (loading) {
    return <div className="loading">Loading expenses...</div>;
  }

  return (
    <div>
      <div className="page-header">
        <h3>Split Bill</h3>
        <button 
          className="btn btn-primary"
          onClick={() => setShowAddExpense(true)}
          disabled={!members.length}
        >
          <FaPlus /> Add Expense
        </button>
      </div>

      {/* Balance Summary */}
      <div className="card" style={{ marginBottom: '20px', background: '#e4f5ee' }}>
        <h4>Summary</h4>
        {members.map((member) => {
          const balance = (balances[member.id]?.paid || 0) - (balances[member.id]?.owed || 0);
          if (member.id === currentUserId) {
            return (
              <div key={member.id} style={{ marginTop: '10px' }}>
                <strong>You {balance >= 0 ? 'are owed' : 'owe'}: </strong>
                <span style={{ 
                  color: balance >= 0 ? '#48bb78' : '#f56565',
                  fontWeight: 'bold'
                }}>
                  ${Math.abs(balance).toFixed(2)}
                </span>
              </div>
            );
          }
          return null;
        })}
      </div>

      {/* Add Expense Form */}
      {showAddExpense && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <h4>Add Expense</h4>
          <form onSubmit={handleAddExpense}>
            <div className="form-group">
              <label>Title</label>
              <input
                type="text"
                value={newExpense.title}
                onChange={(e) => setNewExpense({...newExpense, title: e.target.value})}
                placeholder="e.g., Dinner, Drinks, Movie tickets"
                required
              />
            </div>
            
            <div className="form-group">
              <label>Amount ($)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={newExpense.amount}
                onChange={(e) => setNewExpense({...newExpense, amount: e.target.value})}
                placeholder="0.00"
                required
              />
            </div>
            
            <div className="form-group">
              <label>Split Type</label>
              <select
                value={newExpense.split_type}
                onChange={(e) => setNewExpense({...newExpense, split_type: e.target.value})}
              >
                <option value="equal">Equal Split</option>
              </select>
            </div>
            
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Adding...' : 'Add Expense'}
              </button>
              <button 
                type="button" 
                className="btn btn-outline"
                onClick={() => setShowAddExpense(false)}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Expenses List */}
      <h4>Expenses</h4>
      {expenses.length === 0 ? (
        <p className="empty-state">
          No expenses yet. Add your first expense!
        </p>
      ) : (
        expenses.map(expense => (
          <div key={expense.id} className="card" style={{ marginBottom: '10px' }}>
            <div className="expense-item">
              <div>
                <div className="expense-title">{expense.title}</div>
                <div className="expense-payer">
                  Paid by {expense.paid_by_name}
                </div>
              </div>
              <div className="expense-amount">{Number(expense.amount).toFixed(2)}</div>
            </div>
            
            <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid rgba(22, 70, 56, 0.18)' }}>
              <small className="text-muted">Split details:</small>
              {(expense.splits || []).map(split => {
                const member = members.find(m => m.id === split.user_id);
                return (
                  <div key={`${expense.id}-${split.user_id}`} style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between',
                    fontSize: '0.9rem',
                    marginTop: '5px'
                  }}>
                    <span>
                      {(split.username || member?.username || `User ${split.user_id}`)} {split.user_id === expense.paid_by && '(paid)'}
                    </span>
                    <span style={{ 
                      color: split.paid ? '#48bb78' : '#f56565',
                      fontWeight: split.paid ? 'normal' : 'bold'
                    }}>
                      {Number(split.amount).toFixed(2)}
                      {split.paid && <FaCheck style={{ marginLeft: '5px' }} />}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export default SplitBill;
