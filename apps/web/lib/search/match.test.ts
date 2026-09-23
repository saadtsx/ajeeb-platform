import assert from "node:assert/strict";
import { test } from "vitest";
import { productMatchesSearchQuery, storeMatchesSearchQuery } from "./match";

const milk = {
  name_en: "Milk 1L",
  name_ar: "حليب 1 لتر",
  display_name: "Milk 1L",
  unit: "bottle",
  sku: "MILK1",
  category_name: "Dairy",
};

const almaraiMilk = {
  name_en: "Almarai Full Fat Milk 1L",
  name_ar: "حليب المراعي كامل الدسم 1 لتر",
  display_name: "Almarai Full Fat Milk 1L",
  unit: "1L",
};

const asparagus = {
  name_en: "American Asparagus - 250 g",
  name_ar: "هليون",
  display_name: "American Asparagus - 250 g",
  description: "Fresh farm asparagus",
  category_name: "Fruits & Veg",
};

const appleFresh = {
  name_en: "Apple Red Fresh",
  name_ar: "تفاح أحمر طازج",
  display_name: "Apple Red Fresh",
  category_name: "Fruits & Veg",
};

const eggplant = {
  name_en: "Eggplant",
  name_ar: "باذنجان",
  display_name: "Eggplant",
};

const eggs = {
  name_en: "Eggs 12 pack",
  name_ar: "بيض 12 حبة",
  display_name: "Eggs 12 pack",
};

const groceryStore = {
  business_name: "Al Makaram",
  business_name_ar: "المكارم",
  category_slug: "grocery",
  category_slugs: ["grocery"],
  category_name_en: "Grocery",
  category_name_ar: "بقالة",
  city: "Riyadh",
};

const olaya = {
  business_name: "Al Olaya Super Market",
  business_name_ar: "بقالة العليا",
  category_slug: "grocery",
  category_slugs: ["grocery"],
  category_name_en: "Grocery",
  category_name_ar: "بقالة",
  city: "Riyadh",
};

test("milk matches milk products, not produce named fresh", () => {
  assert.equal(productMatchesSearchQuery(milk, "milk"), true);
  assert.equal(productMatchesSearchQuery(almaraiMilk, "milk"), true);
  assert.equal(productMatchesSearchQuery(asparagus, "milk"), false);
  assert.equal(productMatchesSearchQuery(appleFresh, "milk"), false);
});

test("Almarai milk keeps both tokens", () => {
  assert.equal(productMatchesSearchQuery(almaraiMilk, "Almarai milk"), true);
  assert.equal(productMatchesSearchQuery(milk, "Almarai milk"), false);
  assert.equal(productMatchesSearchQuery(appleFresh, "Almarai milk"), false);
  assert.equal(productMatchesSearchQuery(asparagus, "Almarai milk"), false);
});

test("milk 1L preserves size intent", () => {
  assert.equal(productMatchesSearchQuery(milk, "milk 1L"), true);
  assert.equal(productMatchesSearchQuery(almaraiMilk, "milk 1L"), true);
  assert.equal(
    productMatchesSearchQuery(
      { name_en: "Almarai Milk 500ml", name_ar: "حليب 500 مل", unit: "500ml" },
      "milk 1L"
    ),
    false
  );
  assert.equal(productMatchesSearchQuery(asparagus, "milk 1L"), false);
});

test("Arabic milk query uses localized name", () => {
  assert.equal(productMatchesSearchQuery(milk, "حليب"), true);
  assert.equal(productMatchesSearchQuery(asparagus, "حليب"), false);
});

test("eggs does not match eggplant", () => {
  assert.equal(productMatchesSearchQuery(eggs, "eggs"), true);
  assert.equal(productMatchesSearchQuery(eggplant, "eggs"), false);
});

test("trending phrases do not contaminate the matcher", () => {
  assert.equal(productMatchesSearchQuery(appleFresh, "milk"), false);
  assert.equal(productMatchesSearchQuery(appleFresh, "Fresh milk"), false);
  assert.equal(
    productMatchesSearchQuery(
      { name_en: "Fresh Milk 1L", name_ar: "حليب طازج 1 لتر" },
      "Fresh milk"
    ),
    true
  );
  assert.equal(productMatchesSearchQuery(milk, "milk"), true);
});

test("stores match identity, not grocery category for unrelated queries", () => {
  assert.equal(storeMatchesSearchQuery(groceryStore, "milk"), false);
  assert.equal(storeMatchesSearchQuery(groceryStore, "zzzzqwerty"), false);
  assert.equal(storeMatchesSearchQuery(groceryStore, "Al Makaram"), true);
  assert.equal(storeMatchesSearchQuery(olaya, "Olaya"), true);
  assert.equal(storeMatchesSearchQuery(groceryStore, "grocery"), true);
});
