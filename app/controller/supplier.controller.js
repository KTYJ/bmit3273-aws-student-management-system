const Supplier = require("../models/supplier.model.js");


const {body, query, validationResult} = require("express-validator");

const toUpperCase = value => value.toUpperCase();

const STUDENT_EMAIL_REGEX = /^[A-Za-z0-9._+-]+-[A-Za-z]{2}\d{2}@student\.xyz\.edu\.my$/i;
const STUDENT_EMAIL_MESSAGE = "Use format name-AB12@student.xyz.edu.my.";
const MALAYSIAN_PHONE_REGEX = /^(?:01[02-9]\d{7}|011\d{8})$/;
const MALAYSIAN_PHONE_MESSAGE = "Enter a Malaysian mobile number as 01XXXXXXXX or 011XXXXXXXX using digits only.";

const MALAYSIAN_STATES = [
    "JOHOR", "KEDAH", "KELANTAN", "MELAKA", "NEGERI SEMBILAN", "PAHANG",
    "PERAK", "PERLIS", "PULAU PINANG", "SABAH", "SARAWAK", "SELANGOR",
    "TERENGGANU", "KUALA LUMPUR", "LABUAN", "PUTRAJAYA"
];

const SORT_FIELDS = ["name", "address", "city", "state", "email", "phone"];
const STUDENTS_PER_PAGE = 10;

const SUCCESS_MESSAGES = {
    created: "Student added successfully.",
    updated: "Student updated successfully.",
    deleted: "Student deleted successfully.",
    "deleted-selected": "Selected students deleted successfully."
};

const renderSupplierForm = (res, view, locals = {}) => {
    const selectedState = locals.supplier && locals.supplier.state;
    const normalizedState = typeof selectedState === "string" ? selectedState.toUpperCase() : "";
    const fieldErrors = {};
    (locals.errors || []).forEach(error => {
        if (error.param && !fieldErrors[error.param])
            fieldErrors[error.param] = error.msg;
    });
    res.render(view, {
        ...locals,
        fieldErrors,
        hasErrors: Boolean(locals.errors && locals.errors.length),
        currentPage: locals.currentPage || "students",
        homeActive: (locals.currentPage || "students") === "home",
        studentsActive: (locals.currentPage || "students") === "students",
        stateOptions: MALAYSIAN_STATES.map(value => ({value, selected: value === normalizedState})),
        statePlaceholderSelected: !MALAYSIAN_STATES.includes(normalizedState)
    });
};

const renderNotFound = (res, message) => {
    res.status(404).render("404", {
        pageTitle: "Student not found",
        message,
        studentsActive: true
    });
};

const duplicateEmailMessage = "A student with this email already exists.";
const duplicatePhoneMessage = "A student with this phone number already exists.";

const renderDuplicateEmailError = (res, view, supplier) => {
    res.status(400);
    renderSupplierForm(res, view, {
        supplier,
        errors: [{msg: duplicateEmailMessage, param: "email", location: "body"}]
    });
};

const renderDuplicatePhoneError = (res, view, supplier) => {
    res.status(400);
    renderSupplierForm(res, view, {
        supplier,
        errors: [{msg: duplicatePhoneMessage, param: "phone", location: "body"}]
    });
};

exports.create = [

    // Validate and sanitize the name field.
    body('name', 'The student name is required')
        .trim().isLength({min: 1}).customSanitizer(toUpperCase).escape(),
    body('email', STUDENT_EMAIL_MESSAGE)
        .trim().isEmail().matches(STUDENT_EMAIL_REGEX).customSanitizer(email => email.toLowerCase()),
    body('address', 'Address must include at least one letter')
        .trim().isLength({min: 1}).matches(/.*[\p{L}\p{M}].*/u).customSanitizer(toUpperCase).escape(),
    body('city', 'City must include at least one letter')
        .trim().matches(/.*[\p{L}\p{M}].*/u).customSanitizer(toUpperCase).escape(),
    body('state', 'Select a valid Malaysian state or federal territory')
        .trim().customSanitizer(toUpperCase).isIn(MALAYSIAN_STATES).escape(),
    body('phone', MALAYSIAN_PHONE_MESSAGE).trim().matches(MALAYSIAN_PHONE_REGEX).escape(),

    // Process request after validation and sanitization.
    (req, res, next) => {

        // Extract the validation errors from a request.
        const errors = validationResult(req);

        // Create a genre object with escaped and trimmed data.
        const supplier = new Supplier(req.body);

        if (!errors.isEmpty()) {
            // There are errors. Render the form again with sanitized values/error messages.
            renderSupplierForm(res, 'supplier-add', {pageTitle: "Add student", supplier, errors: errors.array()});
        } else {
            Supplier.emailExists(supplier.email, null, (err, exists) => {
                if (err)
                    return res.status(500).render("500", {message: "Could not verify whether the email is already in use."});
                if (exists)
                    return renderDuplicateEmailError(res, "supplier-add", supplier);

                Supplier.phoneExists(supplier.phone, null, (phoneErr, phoneExists) => {
                    if (phoneErr)
                        return res.status(500).render("500", {message: "Could not verify whether the phone number is already in use."});
                    if (phoneExists)
                        return renderDuplicatePhoneError(res, "supplier-add", supplier);

                    Supplier.create(supplier, (createErr, data) => {
                        if (createErr && createErr.kind === "duplicate_email")
                            return renderDuplicateEmailError(res, "supplier-add", supplier);
                        if (createErr)
                            return res.status(500).render("500", {message: "Error occurred while creating the student."});
                        res.redirect("/students?success=created");
                    });
                });
            });
        }
    }
];

exports.showCreateForm = (req, res) => {
    renderSupplierForm(res, "supplier-add", {pageTitle: "Add student"});
};

exports.home = (req, res) => {
    Supplier.getDashboardStats((err, stats) => {
        if (err)
            return res.status(500).render("500", {message: "Could not load student dashboard statistics."});
        res.render("home", {stats, currentPage: "home", homeActive: true});
    });
};

exports.findAll = (req, res) => {
    const getQueryValue = value => typeof value === "string" ? value.trim() : "";
    const searchTerm = getQueryValue(req.query.q) || getQueryValue(req.query.name);
    const city = getQueryValue(req.query.city);
    const requestedState = getQueryValue(req.query.state).toUpperCase();
    const state = MALAYSIAN_STATES.includes(requestedState) ? requestedState : "";
    const sort = SORT_FIELDS.includes(req.query.sort) ? req.query.sort : "name";
    const direction = req.query.direction === "desc" ? "desc" : "asc";
    const requestedPage = Number(req.query.page);
    const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const successMessage = typeof req.query.success === "string"
        ? SUCCESS_MESSAGES[req.query.success]
        : undefined;

    Supplier.findByCriteria({
        search: searchTerm,
        city,
        state,
        sort,
        direction,
        page,
        pageSize: STUDENTS_PER_PAGE
    }, (err, data, totalCount, currentPage) => {
        if (err)
            return res.status(500).render("500", {message: "There was a problem retrieving the list of students."});

        const totalPages = Math.ceil(totalCount / STUDENTS_PER_PAGE);
        const firstPage = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
        const lastPage = Math.min(totalPages, firstPage + 4);
        const pageUrl = pageNumber => {
            const params = new URLSearchParams();
            if (searchTerm) params.set("q", searchTerm);
            if (city) params.set("city", city);
            if (state) params.set("state", state);
            params.set("sort", sort);
            params.set("direction", direction);
            params.set("page", pageNumber);
            return `/students?${params}`;
        };
        const startRecord = totalCount === 0 ? 0 : (currentPage - 1) * STUDENTS_PER_PAGE + 1;
        const endRecord = Math.min(currentPage * STUDENTS_PER_PAGE, totalCount);
        res.render("supplier-list-all", {
            students: data,
            hasStudents: data.length > 0,
            searchTerm,
            city,
            state,
            currentPage: "students",
            homeActive: false,
            studentsActive: true,
            totalCount,
            startRecord,
            endRecord,
            totalPages,
            hasMultiplePages: totalPages > 1,
            hasPreviousPage: currentPage > 1,
            hasNextPage: currentPage < totalPages,
            previousPageUrl: pageUrl(currentPage - 1),
            nextPageUrl: pageUrl(currentPage + 1),
            paginationPages: Array.from({length: Math.max(0, lastPage - firstPage + 1)}, (_, index) => {
                const pageNumber = firstPage + index;
                return {number: pageNumber, url: pageUrl(pageNumber), selected: pageNumber === currentPage};
            }),
            stateOptions: MALAYSIAN_STATES.map(value => ({value, selected: value === state})),
            sortOptions: SORT_FIELDS.map(value => ({value, label: value[0].toUpperCase() + value.slice(1), selected: value === sort})),
            directionOptions: [
                {value: "asc", label: "Ascending", selected: direction === "asc"},
                {value: "desc", label: "Descending", selected: direction === "desc"}
            ],
            hasCriteria: Boolean(searchTerm || city || state || sort !== "name" || direction !== "asc"),
            successMessage,
            pageTitle: "Students"
        });
    });
};

exports.checkEmail = [
    query("email", STUDENT_EMAIL_MESSAGE).trim().isEmail().matches(STUDENT_EMAIL_REGEX),
    query("excludeId").optional().matches(/^[1-9]\d*$/).custom(id => Number.isSafeInteger(Number(id))),
    (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty())
            return res.status(400).json({message: errors.array()[0].msg});

        const excludeId = req.query.excludeId || null;
        Supplier.emailExists(req.query.email, excludeId, (err, exists) => {
            if (err)
                return res.status(500).json({message: "Could not verify email availability."});
            res.json({exists});
        });
    }
];

exports.checkPhone = [
    query("phone", MALAYSIAN_PHONE_MESSAGE).trim().matches(MALAYSIAN_PHONE_REGEX),
    query("excludeId").optional().matches(/^[1-9]\d*$/).custom(id => Number.isSafeInteger(Number(id))),
    (req, res) => {
        const errors = validationResult(req);
        if (!errors.isEmpty())
            return res.status(400).json({message: errors.array()[0].msg});

        const excludeId = req.query.excludeId || null;
        Supplier.phoneExists(req.query.phone, excludeId, (err, exists) => {
            if (err)
                return res.status(500).json({message: "Could not verify phone availability."});
            res.json({exists});
        });
    }
];

exports.findOne = (req, res) => {
    Supplier.findById(req.params.id, (err, data) => {
        if (err) {
            if (err.kind === "not_found") {
                return renderNotFound(res, `Student with ID ${req.params.id} was not found.`);
            } else {
                return res.status(500).render("500", {message: `Error retrieving student with ID ${req.params.id}.`});
            }
        } else renderSupplierForm(res, "supplier-update", {supplier: data, pageTitle: "Edit student"});
    });
};


exports.update = [

    // Validate and sanitize the name field.
    body('name', 'The student name is required')
        .trim().isLength({min: 1}).customSanitizer(toUpperCase).escape(),
    body('email', STUDENT_EMAIL_MESSAGE)
        .trim().isEmail().matches(STUDENT_EMAIL_REGEX).customSanitizer(email => email.toLowerCase()),
    body('address', 'Address must include at least one letter')
        .trim().isLength({min: 1}).matches(/.*[\p{L}\p{M}].*/u).customSanitizer(toUpperCase).escape(),
    body('city', 'City must include at least one letter')
        .trim().matches(/.*[\p{L}\p{M}].*/u).customSanitizer(toUpperCase).escape(),
    body('state', 'Select a valid Malaysian state or federal territory')
        .trim().customSanitizer(toUpperCase).isIn(MALAYSIAN_STATES).escape(),
    body('phone', MALAYSIAN_PHONE_MESSAGE).trim().matches(MALAYSIAN_PHONE_REGEX).escape(),

    // Process request after validation and sanitization.
    (req, res, next) => {

        // Extract the validation errors from a request.
        const errors = validationResult(req);

        // Create a genre object with escaped and trimmed data.
        const supplier = new Supplier(req.body);
        supplier.i

        if (!errors.isEmpty()) {
            // There are errors. Render the form again with sanitized values/error messages.
            renderSupplierForm(res, 'supplier-update', {supplier, pageTitle: "Edit student", errors: errors.array()});
        } else {
            Supplier.emailExists(supplier.email, req.body.id, (emailErr, exists) => {
                if (emailErr)
                    return res.status(500).render("500", {message: "Could not verify whether the email is already in use."});
                if (exists)
                    return renderDuplicateEmailError(res, "supplier-update", supplier);

                Supplier.phoneExists(supplier.phone, req.body.id, (phoneErr, phoneExists) => {
                    if (phoneErr)
                        return res.status(500).render("500", {message: "Could not verify whether the phone number is already in use."});
                    if (phoneExists)
                        return renderDuplicatePhoneError(res, "supplier-update", supplier);

                    Supplier.updateById(req.body.id, supplier, (updateErr, data) => {
                        if (updateErr && updateErr.kind === "duplicate_email")
                            return renderDuplicateEmailError(res, "supplier-update", supplier);
                        if (updateErr) {
                            if (updateErr.kind === "not_found") {
                                return renderNotFound(res, `Student with ID ${req.body.id} was not found.`);
                            }
                            return res.status(500).render("500", {message: `Error updating Student with id ${req.body.id}`});
                        }
                        res.redirect("/students?success=updated");
                    });
                });
            });
        }
    }
];

exports.remove = (req, res) => {
    Supplier.delete(req.params.id, (err, data) => {
        if (err) {
            if (err.kind === "not_found") {
                return renderNotFound(res, `Student with ID ${req.params.id} was not found.`);
            } else {
                return res.status(500).render("500", {message: `Could not delete student with ID ${req.params.id}.`});
            }
        } else res.redirect("/students?success=deleted");
    });
};

exports.removeSelected = (req, res) => {
    const submittedIds = req.body && req.body.ids;
    const ids = (Array.isArray(submittedIds) ? submittedIds : [submittedIds])
        .filter(id => id !== undefined);
    const validIds = ids.every(id =>
        typeof id === "string" &&
        /^[1-9]\d*$/.test(id) &&
        Number.isSafeInteger(Number(id))
    );

    if (ids.length === 0 || !validIds)
        return res.status(400).send("Select at least one valid student to delete.");

    Supplier.deleteMany([...new Set(ids)], err => {
        if (err)
            res.status(500).render("500", {message: "Could not delete the selected students."});
        else res.redirect("/students?success=deleted-selected");
    });
};

exports.removeAll = (req, res) => {
    Supplier.removeAll((err, data) => {
        if (err)
            res.render("500", {message: `Some error occurred while removing all students.`});
        else res.send({message: `All students were deleted successfully!`});
    });
};