const STORAGE_KEY = "budget-beacon-auth-data";
const LEGACY_STORAGE_KEY = "budget-beacon-data";

const defaultBudgetState = {
    monthlyBudget: 0,
    transactions: [],
};

const state = loadState();

const elements = {
    authModeInput: document.getElementById("authModeInput"),
    authForm: document.getElementById("authForm"),
    emailInput: document.getElementById("emailInput"),
    passwordInput: document.getElementById("passwordInput"),
    authSubmitButton: document.getElementById("authSubmitButton"),
    authMessage: document.getElementById("authMessage"),
    activeUserBadge: document.getElementById("activeUserBadge"),
    logoutButton: document.getElementById("logoutButton"),
    dashboard: document.getElementById("dashboard"),
    welcomeHeading: document.getElementById("welcomeHeading"),
    budgetInput: document.getElementById("budgetInput"),
    saveBudgetButton: document.getElementById("saveBudgetButton"),
    budgetMessage: document.getElementById("budgetMessage"),
    transactionForm: document.getElementById("transactionForm"),
    descriptionInput: document.getElementById("descriptionInput"),
    amountInput: document.getElementById("amountInput"),
    typeInput: document.getElementById("typeInput"),
    categoryInput: document.getElementById("categoryInput"),
    dateInput: document.getElementById("dateInput"),
    filterInput: document.getElementById("filterInput"),
    balanceValue: document.getElementById("balanceValue"),
    incomeValue: document.getElementById("incomeValue"),
    expenseValue: document.getElementById("expenseValue"),
    remainingValue: document.getElementById("remainingValue"),
    budgetUsedLabel: document.getElementById("budgetUsedLabel"),
    budgetProgressBar: document.getElementById("budgetProgressBar"),
    categoryBreakdown: document.getElementById("categoryBreakdown"),
    transactionList: document.getElementById("transactionList"),
};

bootstrap();

function bootstrap() {
    syncDefaultDate();
    syncAuthModeLabel();

    elements.authModeInput.addEventListener("change", syncAuthModeLabel);
    elements.authForm.addEventListener("submit", handleAuthSubmit);
    elements.logoutButton.addEventListener("click", logout);
    elements.saveBudgetButton.addEventListener("click", saveBudget);
    elements.transactionForm.addEventListener("submit", addTransaction);
    elements.filterInput.addEventListener("change", render);
    elements.transactionList.addEventListener("click", handleTransactionAction);

    render();
}

function loadState() {
    const saved = localStorage.getItem(STORAGE_KEY);
    const legacySaved = localStorage.getItem(LEGACY_STORAGE_KEY);

    if (!saved) {
        return {
            users: {},
            sessionEmail: "",
            legacyData: parseBudgetData(legacySaved),
        };
    }

    try {
        const parsed = JSON.parse(saved);
        return {
            users: parseUsers(parsed.users),
            sessionEmail: typeof parsed.sessionEmail === "string" ? parsed.sessionEmail : "",
            legacyData: parseBudgetData(legacySaved),
        };
    } catch {
        return {
            users: {},
            sessionEmail: "",
            legacyData: parseBudgetData(legacySaved),
        };
    }
}

function saveState() {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
            users: state.users,
            sessionEmail: state.sessionEmail,
        })
    );
}

function saveBudget() {
    const currentUser = getCurrentUser();

    if (!currentUser) {
        elements.budgetMessage.textContent = "Log in to save a budget.";
        return;
    }

    const nextBudget = Number(elements.budgetInput.value);

    if (Number.isNaN(nextBudget) || nextBudget < 0) {
        elements.budgetMessage.textContent = "Enter a valid monthly budget.";
        return;
    }

    currentUser.data.monthlyBudget = nextBudget;
    saveState();
    elements.budgetMessage.textContent = "Monthly budget updated.";
    render();
}

function addTransaction(event) {
    event.preventDefault();
    const currentUser = getCurrentUser();

    if (!currentUser) {
        elements.authMessage.textContent = "Log in to add transactions.";
        return;
    }

    const description = elements.descriptionInput.value.trim();
    const amount = Number(elements.amountInput.value);
    const type = elements.typeInput.value;
    const category = elements.categoryInput.value;
    const date = elements.dateInput.value;

    if (!description || Number.isNaN(amount) || amount <= 0 || !date) {
        return;
    }

    currentUser.data.transactions.unshift({
        id: createId(),
        description,
        amount,
        type,
        category,
        date,
    });

    saveState();
    elements.transactionForm.reset();
    elements.typeInput.value = "expense";
    elements.categoryInput.value = "Housing";
    syncDefaultDate();
    render();
}

function handleTransactionAction(event) {
    const button = event.target.closest("[data-delete-id]");

    if (!button) {
        return;
    }

    const id = button.dataset.deleteId;
    const currentUser = getCurrentUser();

    if (!currentUser) {
        return;
    }

    currentUser.data.transactions = currentUser.data.transactions.filter((item) => item.id !== id);
    saveState();
    render();
}

function getComputedData() {
    const currentUser = getCurrentUser();
    const transactions = currentUser?.data.transactions || [];
    const monthlyBudget = currentUser?.data.monthlyBudget || 0;

    const income = transactions
        .filter((item) => item.type === "income")
        .reduce((total, item) => total + item.amount, 0);

    const expenses = transactions
        .filter((item) => item.type === "expense")
        .reduce((total, item) => total + item.amount, 0);

    const balance = income - expenses;
    const remaining = monthlyBudget - expenses;

    const expenseCategories = transactions
        .filter((item) => item.type === "expense")
        .reduce((totals, item) => {
            totals[item.category] = (totals[item.category] || 0) + item.amount;
            return totals;
        }, {});

    const sortedCategories = Object.entries(expenseCategories)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6);

    return {
        income,
        expenses,
        balance,
        remaining,
        sortedCategories,
        monthlyBudget,
        transactions,
    };
}

function render() {
    const currentUser = getCurrentUser();
    const { income, expenses, balance, remaining, sortedCategories, monthlyBudget, transactions } = getComputedData();
    const filter = elements.filterInput.value;
    const filteredTransactions =
        filter === "all"
            ? transactions
            : transactions.filter((item) => item.type === filter);

    elements.dashboard.classList.toggle("is-hidden", !currentUser);
    elements.logoutButton.hidden = !currentUser;
    elements.activeUserBadge.textContent = currentUser ? currentUser.email : "No account active";
    elements.welcomeHeading.textContent = currentUser ? `Welcome back, ${currentUser.email}` : "Welcome";
    elements.budgetInput.value = currentUser && monthlyBudget ? monthlyBudget : "";

    elements.balanceValue.textContent = formatCurrency(balance);
    elements.incomeValue.textContent = formatCurrency(income);
    elements.expenseValue.textContent = formatCurrency(expenses);
    elements.remainingValue.textContent = formatCurrency(remaining);

    const budgetUsed = monthlyBudget > 0 ? Math.min((expenses / monthlyBudget) * 100, 100) : 0;
    elements.budgetUsedLabel.textContent = `${Math.round(budgetUsed)}%`;
    elements.budgetProgressBar.style.width = `${budgetUsed}%`;

    renderBreakdown(sortedCategories, expenses);
    renderTransactions(filteredTransactions);
}

function renderBreakdown(categories, totalExpenses) {
    if (!categories.length) {
        elements.categoryBreakdown.innerHTML =
            '<div class="empty-state">Your expense categories will show up here after you add transactions.</div>';
        return;
    }

    elements.categoryBreakdown.innerHTML = categories
        .map(([category, amount]) => {
            const width = totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0;

            return `
        <div class="breakdown-row">
          <div class="breakdown-header">
            <strong>${escapeHtml(category)}</strong>
            <span>${formatCurrency(amount)}</span>
          </div>
          <div class="mini-track">
            <div class="mini-bar" style="width: ${width}%"></div>
          </div>
        </div>
      `;
        })
        .join("");
}

function renderTransactions(transactions) {
    if (!transactions.length) {
        elements.transactionList.innerHTML =
            '<div class="empty-state">No matching transactions yet. Add one above to get started.</div>';
        return;
    }

    elements.transactionList.innerHTML = transactions
        .map(
            (item) => `
        <article class="transaction-item">
          <div>
            <h4>${escapeHtml(item.description)}</h4>
            <p class="transaction-meta">${escapeHtml(item.category)} • ${formatDate(item.date)}</p>
          </div>
          <div class="transaction-amount ${item.type}">
            ${item.type === "expense" ? "-" : "+"}${formatCurrency(item.amount)}
          </div>
          <button class="delete-button" data-delete-id="${item.id}" aria-label="Delete ${escapeHtml(item.description)}">
            Delete
          </button>
        </article>
      `
        )
        .join("");
}

function formatCurrency(value) {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
    }).format(value);
}

function formatDate(value) {
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(new Date(`${value}T12:00:00`));
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function createBudgetState() {
    return {
        monthlyBudget: defaultBudgetState.monthlyBudget,
        transactions: [],
    };
}

function createId() {
    if (window.crypto?.randomUUID) {
        return window.crypto.randomUUID();
    }

    return `txn-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function handleAuthSubmit(event) {
    event.preventDefault();

    const mode = elements.authModeInput.value;
    const email = normalizeEmail(elements.emailInput.value);
    const password = elements.passwordInput.value;

    if (!email || password.length < 4) {
        elements.authMessage.textContent = "Use a valid email and a password with at least 4 characters.";
        return;
    }

    if (mode === "signup") {
        signUp(email, password);
        return;
    }

    login(email, password);
}

function signUp(email, password) {
    if (state.users[email]) {
        elements.authMessage.textContent = "That account already exists. Try logging in instead.";
        return;
    }

    state.users[email] = {
        password,
        data: Object.keys(state.users).length === 0 ? state.legacyData : createBudgetState(),
    };
    state.sessionEmail = email;
    state.legacyData = createBudgetState();
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    saveState();
    clearAuthInputs();
    elements.authMessage.textContent = "Account created. You're logged in now.";
    elements.budgetMessage.textContent = "";
    render();
}

function login(email, password) {
    const user = state.users[email];

    if (!user || user.password !== password) {
        elements.authMessage.textContent = "Email or password did not match.";
        return;
    }

    state.sessionEmail = email;
    saveState();
    clearAuthInputs();
    elements.authMessage.textContent = "Logged in successfully.";
    elements.budgetMessage.textContent = "";
    render();
}

function logout() {
    state.sessionEmail = "";
    saveState();
    elements.authMessage.textContent = "You have been logged out.";
    elements.budgetMessage.textContent = "";
    render();
}

function getCurrentUser() {
    if (!state.sessionEmail) {
        return null;
    }

    const user = state.users[state.sessionEmail];

    if (!user) {
        return null;
    }

    return {
        email: state.sessionEmail,
        ...user,
    };
}

function normalizeEmail(value) {
    return value.trim().toLowerCase();
}

function clearAuthInputs() {
    elements.authForm.reset();
}

function syncDefaultDate() {
    elements.dateInput.value = new Date().toISOString().split("T")[0];
}

function syncAuthModeLabel() {
    const isSignup = elements.authModeInput.value === "signup";
    elements.authSubmitButton.textContent = isSignup ? "Create account" : "Log in";
    elements.passwordInput.autocomplete = isSignup ? "new-password" : "current-password";
}

function parseUsers(users) {
    if (!users || typeof users !== "object") {
        return {};
    }

    const entries = Object.entries(users).map(([email, user]) => {
        return [
            normalizeEmail(email),
            {
                password: typeof user?.password === "string" ? user.password : "",
                data: parseBudgetData(user?.data),
            },
        ];
    });

    return Object.fromEntries(entries.filter(([, user]) => user.password));
}

function parseBudgetData(data) {
    return {
        monthlyBudget: Number(data?.monthlyBudget) || 0,
        transactions: Array.isArray(data?.transactions)
            ? data.transactions
                .filter((item) => item && typeof item === "object")
                .map((item) => ({
                    id: typeof item.id === "string" ? item.id : createId(),
                    description: typeof item.description === "string" ? item.description : "",
                    amount: Number(item.amount) || 0,
                    type: item.type === "income" ? "income" : "expense",
                    category: typeof item.category === "string" ? item.category : "Other",
                    date: typeof item.date === "string" ? item.date : new Date().toISOString().split("T")[0],
                }))
            : createBudgetState().transactions,
    };
}
